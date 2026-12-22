import { act, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { expect, it, vi } from 'vitest';
import { RewardRepository } from '../../parent/repositories/RewardRepository';
import { TaskCompletionRepository } from '../repositories/TaskCompletionRepository';
import ChildHomeScreen from './ChildHomeScreen';

let childProfileId = 'first-child';
vi.mock('../../../core/auth/AuthContext', () => ({
  useAuth: () => ({ user: { familyId: 'test-family', childProfileId } }),
}));

it('reloads when the child changes or the app comes back to the foreground, without refetching after state updates', async () => {
  const getCompletions = vi.spyOn(TaskCompletionRepository, 'getCompletions').mockResolvedValue([]);
  const getCoinHistory = vi.spyOn(RewardRepository, 'getCoinHistory').mockResolvedValue([]);
  const page = <MemoryRouter><ChildHomeScreen /></MemoryRouter>;
  const { rerender } = render(page);

  expect(await screen.findByText('No tasks planned yet')).toBeInTheDocument();
  expect(getCoinHistory.mock.calls).toEqual([['first-child']]);

  childProfileId = 'second-child';
  await act(async () => {
    rerender(<MemoryRouter><ChildHomeScreen /></MemoryRouter>);
  });
  expect(getCoinHistory.mock.calls).toEqual([['first-child'], ['second-child']]);

  // FF-126: no Refresh button; returning to the app (after the 30 s throttle) reloads the data.
  const realNow = Date.now();
  const now = vi.spyOn(Date, 'now').mockReturnValue(realNow + 60_000);
  await act(async () => {
    document.dispatchEvent(new Event('visibilitychange'));
  });
  now.mockRestore();
  expect(getCoinHistory.mock.calls).toEqual([['first-child'], ['second-child'], ['second-child']]);
  expect(getCompletions.mock.calls.map(([familyId, childId]) => [familyId, childId])).toEqual([
    ['test-family', 'first-child'],
    ['test-family', 'second-child'],
    ['test-family', 'second-child'],
  ]);
});
