import { useCallback, useEffect, useReducer, useRef } from 'react';
import type { DependencyList } from 'react';
import { classifyApiError, type ApiErrorKind } from '../network/apiError';
import { useRefreshRequest } from '../utils/refreshBus';
import { cacheScope, getCached, hashText, setCached } from '../cache/resourceCache';

/**
 * Shared loader for API data in screens — the CLAUDE.md "no useState for API data" rule.
 *
 * Wraps one repository call in a useReducer state machine using the same
 * LOAD_START / LOAD_SUCCESS / LOAD_ERROR actions as the core screens
 * (e.g. ChildDetailScreen), so every screen gets loading → success → error-with-retry.
 *
 * - Pass `loader = null` to skip loading (e.g. no familyId yet); `isLoading` is then false.
 * - Stale responses are ignored: only the latest request may write state.
 * - `setData` replaces the loaded value after a successful save (no refetch needed).
 *
 * UX-13b (FF-172): the last answer of every request is kept (memory, per signed-in user). Coming back to a screen shows
 * it at once — `isLoading` stays false, `isRefreshing` is true — while a fresh copy loads quietly and replaces it. A
 * failed quiet refresh keeps the data on screen (an access error does not). `isLoading` therefore means "there is no
 * data yet", so a spinner shows only on the first visit. The request key is built from the loader's source text, the
 * deps and the error message; pass `{ cache: false }` for a screen that must always load live.
 *
 * Form input state (text fields, toggles, selected tabs) stays in useState — only API data belongs here.
 */
type ResourceState<T> = {
  data: T | null;
  isLoading: boolean;
  isRefreshing: boolean;
  error: string | null;
  errorKind: ApiErrorKind | null;
};

type ResourceAction<T> =
  | { type: 'LOAD_START' }
  | { type: 'LOAD_FRESH' }
  | { type: 'LOAD_CACHED'; data: T }
  | { type: 'LOAD_REFRESH' }
  | { type: 'LOAD_SUCCESS'; data: T }
  | { type: 'LOAD_ERROR'; error: string; errorKind: ApiErrorKind; keepData: boolean; access: boolean }
  | { type: 'SET_DATA'; data: T }
  | { type: 'IDLE' };

function resourceReducer<T>(state: ResourceState<T>, action: ResourceAction<T>): ResourceState<T> {
  switch (action.type) {
    case 'LOAD_START':
      return { ...state, isLoading: true, error: null, errorKind: null };
    case 'LOAD_FRESH':
      return { data: null, isLoading: true, isRefreshing: false, error: null, errorKind: null };
    case 'LOAD_CACHED':
      return { data: action.data, isLoading: false, isRefreshing: true, error: null, errorKind: null };
    case 'LOAD_REFRESH':
      return { ...state, isLoading: state.data === null, isRefreshing: state.data !== null, error: null, errorKind: null };
    case 'LOAD_SUCCESS':
      return { data: action.data, isLoading: false, isRefreshing: false, error: null, errorKind: null };
    case 'LOAD_ERROR':
      if (action.keepData && state.data !== null) return { ...state, isLoading: false, isRefreshing: false };
      // An access error (403 / 404) must not leave the earlier copy on screen.
      return { ...state, data: action.access ? null : state.data, isLoading: false, isRefreshing: false, error: action.error, errorKind: action.errorKind };
    case 'SET_DATA':
      return { ...state, data: action.data };
    case 'IDLE':
      return { ...state, isLoading: false };
    default:
      return state;
  }
}

export interface ApiResource<T> {
  data: T | null;
  /** True only while there is no data yet. */
  isLoading: boolean;
  /** True while a fresh copy loads behind data that is already on screen. */
  isRefreshing: boolean;
  error: string | null;
  /** Why it failed: lets FFErrorState show a permission state instead of Retry (MOB-007). */
  errorKind: ApiErrorKind | null;
  reload: () => void;
  setData: (data: T) => void;
}

export function useApiResource<T>(
  loader: (() => Promise<T>) | null,
  deps: DependencyList,
  errorMessage: string,
  options?: { cache?: boolean },
): ApiResource<T> {
  const useCache = options?.cache !== false;
  const keyFor = (fn: (() => Promise<T>) | null): string | null => {
    if (!useCache || !fn) return null;
    try {
      return `${cacheScope()}|${hashText(`${fn.toString()}|${JSON.stringify(deps)}|${errorMessage}`)}`;
    } catch {
      return null; // deps that cannot be serialised: load live, no saved copy
    }
  };

  const initialKey = keyFor(loader);
  const initialCached = initialKey ? getCached<T>(initialKey) : undefined;
  const [state, dispatch] = useReducer(
    resourceReducer as (s: ResourceState<T>, a: ResourceAction<T>) => ResourceState<T>,
    {
      data: initialCached ? initialCached.data : null,
      isLoading: loader !== null && !initialCached,
      isRefreshing: loader !== null && !!initialCached,
      error: null,
      errorKind: null,
    },
  );
  const requestIdRef = useRef(0);
  const loaderRef = useRef(loader);
  loaderRef.current = loader;
  const keyRef = useRef<string | null>(initialKey);
  const lastKeyRef = useRef<string | null>(initialKey);

  const run = useCallback(() => {
    const currentLoader = loaderRef.current;
    const requestId = ++requestIdRef.current;
    if (!currentLoader) {
      dispatch({ type: 'IDLE' });
      return;
    }
    const key = keyRef.current;
    if (!key) {
      dispatch({ type: 'LOAD_START' });
    } else if (key !== lastKeyRef.current) {
      // A different request (new id in deps): show its saved answer, or start empty. Never the previous one's data.
      lastKeyRef.current = key;
      const saved = getCached<T>(key);
      dispatch(saved ? { type: 'LOAD_CACHED', data: saved.data } : { type: 'LOAD_FRESH' });
    } else {
      dispatch({ type: 'LOAD_REFRESH' });
    }
    currentLoader().then(
      (data) => {
        if (key) setCached(key, data);
        if (requestId === requestIdRef.current) dispatch({ type: 'LOAD_SUCCESS', data });
      },
      (caught: unknown) => {
        if (requestId !== requestIdRef.current) return;
        const classified = classifyApiError(caught, errorMessage);
        const access = classified.kind === 'forbidden' || classified.kind === 'not_found';
        // Keep the screen's own wording for transient failures; use the classified sentence for access/absence.
        const message = access ? classified.message : errorMessage;
        dispatch({ type: 'LOAD_ERROR', error: message, errorKind: classified.kind, keepData: key !== null && !access, access });
      },
    );
  }, [errorMessage]);

  // The key follows the latest render, so run() (called from the effect or by reload()) always sees the current one.
  keyRef.current = keyFor(loader);

  useEffect(() => {
    run();
    // Invalidate in-flight requests when deps change or the screen unmounts.
    return () => { requestIdRef.current += 1; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  useRefreshRequest(run);

  const setData = useCallback((data: T) => {
    if (keyRef.current) setCached(keyRef.current, data);
    dispatch({ type: 'SET_DATA', data });
  }, []);

  return { data: state.data, isLoading: state.isLoading, isRefreshing: state.isRefreshing, error: state.error, errorKind: state.errorKind, reload: run, setData };
}
