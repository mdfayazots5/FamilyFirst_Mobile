import axios, { type AxiosError, type InternalAxiosRequestConfig } from 'axios';
import { MasterApiReference } from '../api/MasterApiReference';
import { AppConfig } from '../config/appConfig';
import { SecureStorageService } from '../storage/SecureStorageService';
import { clearResourceCache } from '../cache/resourceCache';
import type { ApiResponse } from './apiTypes';
import { stripRoleSuffixDeep } from '../utils/names';
import { haptics } from '../utils/haptics';
import { island } from '../island/islandStore';

type RefreshTokenPayload = {
  accessToken: string;
  refreshToken: string;
};

interface SessionRequest extends InternalAxiosRequestConfig {
  retried?: boolean;
  sentAccessToken?: string;
  sentRefreshToken?: string | null;
}

const clientOptions = {
  baseURL: AppConfig.apiBaseUrl,
  timeout: 20_000,
  headers: { 'Content-Type': 'application/json' },
};

const apiClient = axios.create(clientOptions);
const refreshClient = axios.create(clientOptions);

/*
 * UX-13 (MOBILE_ISSUE_CATALOG): returning to a screen refetched everything and showed a full loader again. A read
 * (GET) answered in the last 30 s is reused for the same account, URL and query; in-flight reads are shared. Any
 * successful write (POST, PUT, PATCH, DELETE) clears the cache, so a change made in the app always shows. The cache
 * sits in the adapter, below the interceptors, so token handling and error mapping are unchanged.
 */
const READ_CACHE_TTL_MS = 30_000;
const READ_ONLY_POST = /\/(GetMasters|GetDataByCode|GetDataBySearch)\b/i;
const readCache = new Map<string, { at: number; response: Promise<import('axios').AxiosResponse> }>();
// Writes that are not a "save" to the person: sign-in, location pings and SOS (those screens speak for themselves),
// notification read marks and upload preparation.
const QUIET_WRITE = /\/(auth|safety|notifications)\b|upload/i;
const announceSave = (ok: boolean) =>
  island.show({ id: 'save', title: ok ? 'Saved' : 'Not saved', tone: ok ? 'success' : 'alert', duration: ok ? 1600 : 3000 });
const baseAdapter = axios.getAdapter(apiClient.defaults.adapter ?? axios.defaults.adapter);

export function clearReadCache(): void {
  readCache.clear();
}

apiClient.defaults.adapter = (config) => {
  const method = (config.method ?? 'get').toLowerCase();
  if (method !== 'get') {
    const write = baseAdapter(config);
    // Lookups are reads sent as POST (GetMasters, GetDataByCode, GetDataBySearch). Clearing on them wiped the cache
    // on nearly every screen, so a revisit refetched everything (FF-158 retest: Weekly Digest 2.2 s on revisit).
    if (!READ_ONLY_POST.test(config.url ?? '')) {
      write.then(() => { readCache.clear(); clearResourceCache(); }, () => undefined);
      // Saves are felt: one buzz for done, a different one for refused.
      if (!config.url?.includes('/auth/refresh')) write.then(haptics.success, haptics.error);
      if (!QUIET_WRITE.test(config.url ?? '')) write.then(() => announceSave(true), () => announceSave(false));
    }
    return write;
  }
  const headers = config.headers as { get?: (name: string) => unknown; Authorization?: unknown } | undefined;
  const auth = String(headers?.get?.('Authorization') ?? headers?.Authorization ?? '');
  const key = JSON.stringify([auth, config.baseURL, config.url, config.params ?? null]);
  const cached = readCache.get(key);
  if (cached && Date.now() - cached.at < READ_CACHE_TTL_MS) return cached.response;
  const response = baseAdapter(config);
  readCache.set(key, { at: Date.now(), response });
  response.catch(() => {
    if (readCache.get(key)?.response === response) readCache.delete(key);
  });
  return response;
};
export const apiForbiddenEvent = 'familyfirst:api-forbidden';

const anonymousAuthPaths = new Set<string>([
  MasterApiReference.Auth.Login,
  MasterApiReference.Auth.RefreshToken,
]);

const publicSharePrefixes = [
  MasterApiReference.Vault.ShareToken,
  MasterApiReference.Medical.EmergencyCardByToken,
].map(path => path.replace(':token', ''));

/** Dispatched when the server rejects the refresh token; AuthContext clears state and routes to /login. */
export const apiSessionExpiredEvent = 'familyfirst:session-expired';

class RefreshRejectedError extends Error {}

const isRefreshRejected = (error: unknown): boolean => {
  if (error instanceof RefreshRejectedError) return true;
  const status = axios.isAxiosError(error) ? error.response?.status : undefined;
  return status === 400 || status === 401;
};

const expireSession = () => {
  SecureStorageService.clearAll();
  window.dispatchEvent(new CustomEvent(apiSessionExpiredEvent));
};

let pendingRefresh: { refreshToken: string; result: Promise<string> } | undefined;
let lastRotation: { previous: string; current: string } | undefined;

const refreshAccessToken = (refreshToken: string): Promise<string> => {
  if (pendingRefresh?.refreshToken === refreshToken) return pendingRefresh.result;

  const result = refreshClient
    .post<ApiResponse<RefreshTokenPayload>>(MasterApiReference.Auth.RefreshToken, { refreshToken })
    .then(({ data }) => {
      const tokens = data.data;
      if (!data.succeeded || !tokens?.accessToken || !tokens.refreshToken) {
        throw new RefreshRejectedError(data.message ?? 'Refresh token response did not include token data.');
      }
      if (SecureStorageService.getRefreshToken() !== refreshToken) {
        throw new Error('The session changed during token refresh.');
      }

      SecureStorageService.saveAccessToken(tokens.accessToken);
      SecureStorageService.saveRefreshToken(tokens.refreshToken);
      lastRotation = { previous: refreshToken, current: tokens.refreshToken };
      return tokens.accessToken;
    })
    .catch(error => {
      // Only a definitive rejection ends the session. Network errors, timeouts and 5xx keep the session (and the
      // P9 emergency offline cache) so a flaky connection never logs the user out.
      if (isRefreshRejected(error) && SecureStorageService.getRefreshToken() === refreshToken) {
        expireSession();
      }
      throw error;
    })
    .finally(() => {
      if (pendingRefresh?.result === result) pendingRefresh = undefined;
    });

  pendingRefresh = { refreshToken, result };
  return result;
};

apiClient.interceptors.request.use((config: SessionRequest) => {
  const path = config.url?.split('?')[0] ?? '';
  if (anonymousAuthPaths.has(path) || publicSharePrefixes.some(prefix => path.startsWith(prefix))) {
    return config;
  }

  const token = SecureStorageService.getAccessToken();
  if (token && (!config.headers.has('Authorization') || config.retried)) {
    config.sentAccessToken = token;
    config.sentRefreshToken = SecureStorageService.getRefreshToken();
    config.headers.set('Authorization', 'Bearer ' + token);
  }
  return config;
});

apiClient.interceptors.response.use(
  response => {
    // The seeded accounts keep the role inside their name; the role is shown on its own (FF-176).
    stripRoleSuffixDeep(response.data);
    return response;
  },
  async (error: AxiosError<ApiResponse<unknown>>) => {
    const status = error.response?.status;
    const request: SessionRequest | undefined = error.config;

    // A refused write (save, delete, approve) has no screen state to explain it: show the permission toast.
    // A refused read is explained by the screen itself (FFErrorState forbidden), so no duplicate toast (MOB-007).
    if (status === 403 && (request?.method ?? 'get').toLowerCase() !== 'get') {
      const data = error.response?.data;
      const message = data?.errors?.[0]?.message || data?.message || 'You do not have permission to do that.';
      window.dispatchEvent(new CustomEvent<string>(apiForbiddenEvent, { detail: message }));
    }

    if (status !== 401 || !request?.sentAccessToken || request.retried) throw error;

    const accessToken = SecureStorageService.getAccessToken();
    const refreshToken = SecureStorageService.getRefreshToken();
    if (!accessToken) throw error;
    request.retried = true;

    if (request.sentRefreshToken !== refreshToken) {
      if (lastRotation?.previous !== request.sentRefreshToken
        || lastRotation?.current !== refreshToken
        || accessToken === request.sentAccessToken) throw error;
    } else if (accessToken === request.sentAccessToken) {
      if (!refreshToken) {
        expireSession();
        throw error;
      }
      await refreshAccessToken(refreshToken);
    }

    return apiClient(request);
  },
);

export default apiClient;
