import axios from 'axios';
import type { ApiResponse } from './apiTypes';

/**
 * What went wrong, in the terms a screen needs to choose its state (audit FF-102, MOB-004/005/007):
 * - forbidden: the role may not see this. Retrying will not help.
 * - not_found: the record or feature does not exist.
 * - offline: no network. Retrying later helps.
 * - validation: the request was refused as invalid (400/422).
 * - server: the server failed (5xx). Retrying may help.
 * - generic: anything else.
 */
export type ApiErrorKind = 'forbidden' | 'not_found' | 'offline' | 'validation' | 'server' | 'generic';

export interface ClassifiedApiError {
  kind: ApiErrorKind;
  /** A sentence safe to show a family member. Never a raw "Request failed with status code …". */
  message: string;
  status?: number;
}

const defaultMessages: Record<ApiErrorKind, string> = {
  forbidden: 'You do not have access to this. Ask your family admin if you need it.',
  not_found: 'We could not find this. It may have been removed.',
  offline: 'You are offline. Check your connection and try again.',
  validation: 'Some details were not accepted. Please check and try again.',
  server: 'Our server had a problem. Please try again in a moment.',
  generic: 'Something went wrong. Please try again.',
};

/** True when a message is transport noise that must never reach the screen. */
const isRawTransportMessage = (message: string) =>
  /request failed with status code|network error|timeout of \d+ms exceeded|^\w*error$/i.test(message.trim());

export function classifyApiError(error: unknown, fallback?: string): ClassifiedApiError {
  if (axios.isAxiosError(error)) {
    const status = error.response?.status;
    const data = error.response?.data as Partial<ApiResponse<unknown>> | undefined;
    const serverMessage = data?.errors?.[0]?.message || data?.message || '';

    let kind: ApiErrorKind;
    if (!error.response) kind = 'offline';
    else if (status === 403) kind = 'forbidden';
    else if (status === 404) kind = 'not_found';
    else if (status === 400 || status === 409 || status === 422) kind = 'validation';
    else if (status !== undefined && status >= 500) kind = 'server';
    else kind = 'generic';

    // A server sentence is DB-driven and human (IErrorCodeService); prefer it except for 5xx and 404.
    const useServer = serverMessage && !isRawTransportMessage(serverMessage) && kind !== 'server' && kind !== 'not_found';
    if (useServer) return { kind, status, message: serverMessage };
    // Offline and not-found have a known cause: say it. A screen's generic fallback ("could not load… try again")
    // hid "you are offline" and suggested retrying a missing record (forced-error check, 2026-12-22).
    const message = kind === 'offline' || kind === 'not_found' ? defaultMessages[kind] : fallback ?? defaultMessages[kind];
    return { kind, status, message };
  }

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return { kind: 'offline', message: defaultMessages.offline };
  }

  // Non-HTTP errors carry developer text (e.g. "…: empty response from server"): never shown to families.
  return { kind: 'generic', message: fallback ?? defaultMessages.generic };
}

/** Retry only helps when the cause can pass. */
export const isRetryable = (kind: ApiErrorKind | null | undefined) =>
  kind === 'offline' || kind === 'server' || kind === 'generic';
