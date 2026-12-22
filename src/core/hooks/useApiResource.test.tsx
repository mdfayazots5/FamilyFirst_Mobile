import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import { clearResourceCache } from '../cache/resourceCache';
import { useApiResource } from './useApiResource';

beforeEach(() => clearResourceCache());

const render = (loader: (() => Promise<string>) | null, deps: unknown[] = ['family-1'], options?: { cache?: boolean }) =>
  renderHook(() => useApiResource(loader, deps, 'Could not load.', options));

it('shows a spinner only the first time, then the saved data at once on a revisit (FF-172)', async () => {
  const loader = vi.fn().mockResolvedValueOnce('first').mockResolvedValueOnce('second');
  const first = render(loader);
  expect(first.result.current.isLoading).toBe(true);
  await waitFor(() => expect(first.result.current.data).toBe('first'));
  first.unmount();

  const second = render(loader);
  // No spinner: the saved answer is there on the very first render, and a fresh copy loads behind it.
  expect(second.result.current.isLoading).toBe(false);
  expect(second.result.current.data).toBe('first');
  expect(second.result.current.isRefreshing).toBe(true);
  await waitFor(() => expect(second.result.current.data).toBe('second'));
  expect(second.result.current.isRefreshing).toBe(false);
});

it('keeps the data on screen when the quiet refresh fails', async () => {
  const loader = vi.fn().mockResolvedValueOnce('kept').mockRejectedValueOnce(new Error('network'));
  const first = render(loader);
  await waitFor(() => expect(first.result.current.data).toBe('kept'));
  first.unmount();

  const second = render(loader);
  await waitFor(() => expect(second.result.current.isRefreshing).toBe(false));
  expect(second.result.current.data).toBe('kept');
  expect(second.result.current.error).toBeNull();
});

it('shows an error when there is nothing saved and the first load fails', async () => {
  const loader = vi.fn().mockRejectedValue(new Error('network'));
  const view = render(loader);
  await waitFor(() => expect(view.result.current.error).toBe('Could not load.'));
  expect(view.result.current.data).toBeNull();
});

it('does not show one request\'s data for another (different deps)', async () => {
  const loader = vi.fn((): Promise<string> => Promise.resolve('data'));
  const a = renderHook(({ id }) => useApiResource(() => loader(), [id], 'Could not load.'), { initialProps: { id: 'a' } });
  await waitFor(() => expect(a.result.current.data).toBe('data'));
  loader.mockImplementation(() => new Promise<string>(() => undefined));
  a.rerender({ id: 'b' });
  await waitFor(() => expect(a.result.current.isLoading).toBe(true));
  expect(a.result.current.data).toBeNull();
});

it('forgets saved data once the cache is cleared (a write or a sign-out)', async () => {
  const loader = vi.fn().mockResolvedValue('value');
  const first = render(loader);
  await waitFor(() => expect(first.result.current.data).toBe('value'));
  first.unmount();
  act(() => clearResourceCache());
  const second = render(loader);
  expect(second.result.current.isLoading).toBe(true);
  expect(second.result.current.data).toBeNull();
});

it('always loads live when a screen opts out of saving', async () => {
  const loader = vi.fn().mockResolvedValue('live');
  const first = render(loader, ['x'], { cache: false });
  await waitFor(() => expect(first.result.current.data).toBe('live'));
  first.unmount();
  const second = render(loader, ['x'], { cache: false });
  expect(second.result.current.isLoading).toBe(true);
});
