import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { expect, it, vi } from 'vitest';
import { RewardRepository } from '../repositories/RewardRepository';
import { RewardAddScreen } from './RewardScreens';

vi.mock('../../../core/auth/AuthContext', () => ({
  useAuth: () => ({ user: { familyId: 'test-family' } }),
}));

it('lets a parent add a custom family reward on its own page and returns to the catalogue (FF-131, FF-171)', async () => {
  // Categories come from the live RewardCategory lookup (FF-080).
  vi.spyOn(RewardRepository, 'getRewardCategories').mockResolvedValue([{ code: 'Outing', label: 'Outing' }, { code: 'ScreenTime', label: 'Screen time' }]);
  const createReward = vi.spyOn(RewardRepository, 'createReward').mockResolvedValue({
    id: 'new-reward', name: 'Extra cycling time', category: 'Outing', coinCost: 40, isEnabled: true, icon: '',
  });

  render(
    <MemoryRouter initialEntries={['/parent/rewards/new']}>
      <Routes>
        <Route path="/parent/rewards/new" element={<RewardAddScreen />} />
        <Route path="/parent/rewards" element={<p>Reward catalogue page</p>} />
      </Routes>
    </MemoryRouter>,
  );
  const form = await screen.findByRole('form', { name: 'Add reward' });

  // Too-low coin cost is rejected before any request.
  fireEvent.change(screen.getByLabelText('Reward name'), { target: { value: 'Extra cycling time' } });
  fireEvent.change(screen.getByLabelText('Coin cost'), { target: { value: '5' } });
  await screen.findByRole('option', { name: 'Outing' });
  fireEvent.change(screen.getByLabelText('Category'), { target: { value: 'Outing' } });
  fireEvent.submit(form);
  expect(await screen.findByRole('alert')).toHaveTextContent('10 to 9999');
  expect(createReward).not.toHaveBeenCalled();

  fireEvent.change(screen.getByLabelText('Coin cost'), { target: { value: '40' } });
  fireEvent.submit(form);

  expect(await screen.findByText('Reward catalogue page')).toBeInTheDocument();
  expect(createReward).toHaveBeenCalledWith('test-family', {
    name: 'Extra cycling time', coinCost: 40, category: 'Outing', description: undefined,
  });
});
