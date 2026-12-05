import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { expect, it, vi } from 'vitest';
import { RewardRepository } from '../../parent/repositories/RewardRepository';
import { TaskCompletionRepository } from '../repositories/TaskCompletionRepository';
import ChildHomeScreen from './ChildHomeScreen';

let childProfileId = 'first-child';
vi.mock('../../../core/auth/AuthContext', () => ({
  useAuth: () => ({ user: { familyId: 'test-family', childProfileId } }),
}));

it('reloads when the child changes or requests a refresh, without refetching after state updates', async () => {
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

  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Refresh' }));
  });
  expect(getCoinHistory.mock.calls).toEqual([['first-child'], ['second-child'], ['second-child']]);
  expect(getCompletions.mock.calls.map(([familyId, childId]) => [familyId, childId])).toEqual([
    ['test-family', 'first-child'],
    ['test-family', 'second-child'],
    ['test-family', 'second-child'],
  ]);
});
