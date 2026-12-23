import { afterEach, expect, it, vi } from 'vitest';
import { island } from './islandStore';

afterEach(() => { island.clear(); vi.useRealTimers(); });

it('shows the newest message and returns to the one still waiting', () => {
  vi.useFakeTimers();
  island.show({ id: 'offline', title: 'Offline', duration: 0 });
  island.show({ id: 'save', title: 'Saved', duration: 2000 });
  expect(island.current()?.title).toBe('Saved');
  vi.advanceTimersByTime(2000);
  expect(island.current()?.title).toBe('Offline');
});

it('replaces a message with the same id and restarts its time', () => {
  vi.useFakeTimers();
  island.show({ id: 'save', title: 'Saved', duration: 2000 });
  vi.advanceTimersByTime(1500);
  island.show({ id: 'save', title: 'Not saved', duration: 2000 });
  vi.advanceTimersByTime(1500);
  expect(island.current()?.title).toBe('Not saved');
  vi.advanceTimersByTime(500);
  expect(island.current()).toBeUndefined();
});
