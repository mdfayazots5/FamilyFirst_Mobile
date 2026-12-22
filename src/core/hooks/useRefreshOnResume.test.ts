import { renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useRefreshOnResume } from './useRefreshOnResume';

const showApp = () => document.dispatchEvent(new Event('visibilitychange'));

describe('useRefreshOnResume (FF-126: no Refresh buttons)', () => {
  afterEach(() => vi.restoreAllMocks());

  it('reloads when the app becomes visible again after the throttle window', () => {
    const start = Date.now();
    const now = vi.spyOn(Date, 'now').mockReturnValue(start);
    const reload = vi.fn();
    renderHook(() => useRefreshOnResume(reload, 30_000));

    now.mockReturnValue(start + 31_000);
    showApp();

    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('does not reload twice within the throttle window', () => {
    const start = Date.now();
    const now = vi.spyOn(Date, 'now').mockReturnValue(start);
    const reload = vi.fn();
    renderHook(() => useRefreshOnResume(reload, 30_000));

    now.mockReturnValue(start + 5_000);
    showApp();
    now.mockReturnValue(start + 40_000);
    showApp();
    now.mockReturnValue(start + 50_000);
    showApp();

    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('stops listening after unmount', () => {
    const start = Date.now();
    const now = vi.spyOn(Date, 'now').mockReturnValue(start);
    const reload = vi.fn();
    const { unmount } = renderHook(() => useRefreshOnResume(reload, 30_000));
    unmount();

    now.mockReturnValue(start + 60_000);
    showApp();

    expect(reload).not.toHaveBeenCalled();
  });
});
