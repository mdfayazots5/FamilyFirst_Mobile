import { AxiosError, AxiosHeaders } from 'axios';
import { describe, expect, it } from 'vitest';
import { classifyApiError, isRetryable } from './apiError';

const httpError = (status: number, data?: unknown) =>
  new AxiosError('Request failed with status code ' + status, 'ERR_BAD_RESPONSE', undefined, undefined, {
    status,
    statusText: '',
    headers: {},
    config: { headers: new AxiosHeaders() },
    data,
  });

describe('classifyApiError (FF-102: no raw status text, Retry only when it helps)', () => {
  it('maps 403 to forbidden and keeps the server sentence', () => {
    const result = classifyApiError(httpError(403, { errors: [{ code: 'P', message: 'Only the finance manager can see this.' }] }));
    expect(result.kind).toBe('forbidden');
    expect(result.message).toBe('Only the finance manager can see this.');
    expect(isRetryable(result.kind)).toBe(false);
  });

  it('maps 404 to not_found with a human message, never the raw status text', () => {
    const result = classifyApiError(httpError(404), 'We could not load family goals. Please try again.');
    expect(result.kind).toBe('not_found');
    expect(result.message).not.toMatch(/try again/i);
    expect(result.message).not.toMatch(/status code/i);
  });

  it('maps 400 and 422 to validation', () => {
    expect(classifyApiError(httpError(400)).kind).toBe('validation');
    expect(classifyApiError(httpError(422)).kind).toBe('validation');
  });

  it('maps 5xx to server, retryable, and hides server internals', () => {
    const result = classifyApiError(httpError(500, { message: 'NullReferenceException at …' }), 'Could not load.');
    expect(result.kind).toBe('server');
    expect(result.message).toBe('Could not load.');
    expect(isRetryable(result.kind)).toBe(true);
  });

  it('maps a request with no response to offline', () => {
    const error = new AxiosError('Network Error', 'ERR_NETWORK');
    const result = classifyApiError(error, 'We could not load family goals. Please try again.');
    expect(result.kind).toBe('offline');
    expect(result.message).toMatch(/offline/i);
  });

  it('never shows developer text from a non-HTTP error', () => {
    const result = classifyApiError(new Error('Repo.get: empty response from server'), 'Please try again.');
    expect(result).toEqual({ kind: 'generic', message: 'Please try again.' });
  });
});
