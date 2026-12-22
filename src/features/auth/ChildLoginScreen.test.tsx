import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, expect, it, vi } from 'vitest';
import { AuthRepository } from '../../core/repositories/AuthRepository';
import ChildLoginScreen from './ChildLoginScreen';

const handleAuthResponse = vi.fn();
vi.mock('../../core/auth/AuthContext', () => ({
  useAuth: () => ({ handleAuthResponse }),
}));

const renderScreen = () => render(
  <MemoryRouter initialEntries={['/child-login']}>
    <Routes>
      <Route path="/child-login" element={<ChildLoginScreen />} />
      <Route path="/" element={<p>Signed-in home</p>} />
      <Route path="/login" element={<p>Adult login</p>} />
    </Routes>
  </MemoryRouter>,
);
const pressPin = (pin: string) => pin.split('').forEach((digit) => fireEvent.click(screen.getByRole('button', { name: digit })));

beforeEach(() => { handleAuthResponse.mockReset(); vi.restoreAllMocks(); });

it('signs a child in with their mobile number and PIN, with no parent hand-over (FF-173)', async () => {
  const verify = vi.spyOn(AuthRepository, 'verifyPinByPhone').mockResolvedValue({ accessToken: 'a', refreshToken: 'r', user: { id: 'u', role: 'CHILD' } } as never);
  renderScreen();
  fireEvent.change(screen.getByLabelText('Mobile number'), { target: { value: '9000000099' } });
  pressPin('2580');
  await waitFor(() => expect(verify).toHaveBeenCalledWith('9000000099', '+91', '2580'));
  expect(await screen.findByText('Signed-in home')).toBeInTheDocument();
  expect(handleAuthResponse).toHaveBeenCalledTimes(1);
});

it('asks for a valid mobile number before sending the PIN', async () => {
  const verify = vi.spyOn(AuthRepository, 'verifyPinByPhone');
  renderScreen();
  fireEvent.change(screen.getByLabelText('Mobile number'), { target: { value: '12345' } });
  pressPin('2580');
  expect(await screen.findByRole('alert')).toHaveTextContent(/valid 10-digit/i);
  expect(verify).not.toHaveBeenCalled();
});

it('shows one clear message and clears the PIN when sign-in is refused', async () => {
  vi.spyOn(AuthRepository, 'verifyPinByPhone').mockRejectedValue(new Error('refused'));
  renderScreen();
  fireEvent.change(screen.getByLabelText('Mobile number'), { target: { value: '9000000099' } });
  pressPin('1357');
  expect(await screen.findByRole('alert')).toHaveTextContent(/did not match/i);
  expect(handleAuthResponse).not.toHaveBeenCalled();
});

it('does not offer a switch from a parent phone', () => {
  renderScreen();
  expect(screen.queryByText(/switch to child/i)).toBeNull();
});
