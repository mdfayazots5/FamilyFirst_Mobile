/** What the island at the top of the screen is saying right now (UI standard v5, Dynamic Island). Newest wins. */
export interface IslandItem {
  id: string;
  title: string;
  body?: string;
  tone?: 'info' | 'success' | 'alert';
  onTap?: () => void;
  /** Milliseconds on screen. 0 keeps it until dismissed. */
  duration?: number;
}

let items: IslandItem[] = [];
const listeners = new Set<() => void>();
const timers = new Map<string, ReturnType<typeof setTimeout>>();
const emit = () => listeners.forEach((listener) => listener());

export const island = {
  subscribe: (listener: () => void) => {
    listeners.add(listener);
    return () => { listeners.delete(listener); };
  },
  current: (): IslandItem | undefined => items[items.length - 1],
  dismiss: (id: string) => {
    clearTimeout(timers.get(id));
    timers.delete(id);
    items = items.filter((item) => item.id !== id);
    emit();
  },
  /** Showing an id again replaces it and restarts its time. */
  show: (item: IslandItem) => {
    clearTimeout(timers.get(item.id));
    items = [...items.filter((other) => other.id !== item.id), item];
    const duration = item.duration ?? 4000;
    if (duration > 0) timers.set(item.id, setTimeout(() => island.dismiss(item.id), duration));
    emit();
  },
  clear: () => items.forEach((item) => island.dismiss(item.id)),
};
