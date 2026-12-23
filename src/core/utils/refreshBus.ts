import { useEffect, useRef } from 'react';

/** Pull to refresh: the shell asks, and every loader on the screen reloads. */
type Listener = () => unknown;
const listeners = new Set<Listener>();

export const hasRefreshListeners = () => listeners.size > 0;

export const requestRefresh = () => {
  listeners.forEach((listener) => void listener());
};

export function useRefreshRequest(reload: Listener): void {
  const reloadRef = useRef(reload);
  reloadRef.current = reload;
  useEffect(() => {
    const listener = () => reloadRef.current();
    listeners.add(listener);
    return () => { listeners.delete(listener); };
  }, []);
}
