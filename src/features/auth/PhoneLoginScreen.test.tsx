import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { AxiosError, AxiosHeaders } from 'axios';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { AuthRepository } from '../../core/repositories/AuthRepository';
import PhoneLoginScreen from './PhoneLoginScreen';

const handleAuthResponse = vi.fn();
vi.mock('../../core/auth/AuthContext', () => ({
  useAuth: () => ({ handleAuthResponse }),
}));

const renderScreen = () => render(
  <MemoryRouter initialEntries={['/login']}>
    <Routes>
      <Route path="/login" element={<PhoneLoginScreen />} />
      <Route path="/" element={<p>Signed-in home</p>} />
    </Routes>
  </MemoryRouter>,
);
const pressPin = (pin: string) => pin.split('').forEach((digit) => fireEvent.click(screen.getByRole('button', { name: digit })));
const enterPhone = (value: string) => fireEvent.change(screen.getByLabelText('Mobile number'), { target: { value } });

beforeEach(() => { handleAuthResponse.mockReset(); vi.restoreAllMocks(); });
afterEach(() => cleanup());

it('signs every role in with mobile number and a 6-digit PIN, submitting on the sixth digit (FF-174)', async () => {
  const login = vi.spyOn(AuthRepository, 'loginWithPin').mockResolvedValue({ accessToken: 'a', refreshToken: 'r', user: { id: 'u', role: 'PARENT' } } as never);
  renderScreen();
  enterPhone('9000000003');
  pressPin('25801');
  expect(login).not.toHaveBeenCalled();
  pressPin('4');
  await waitFor(() => expect(login).toHaveBeenCalledWith('9000000003', '+91', '258014'));
  expect(await screen.findByText('Signed-in home')).toBeInTheDocument();
  expect(handleAuthResponse).toHaveBeenCalledTimes(1);
});

it('has no OTP, password or child-switch option', () => {
  renderScreen();
  expect(screen.queryByText(/otp/i)).toBeNull();
  expect(screen.queryByLabelText(/password/i)).toBeNull();
  expect(screen.queryByText(/child or elder/i)).toBeNull();
});

it('asks for a valid mobile number before sending the PIN', async () => {
  const login = vi.spyOn(AuthRepository, 'loginWithPin');
  renderScreen();
  enterPhone('12345');
  pressPin('258014');
  expect(await screen.findByRole('alert')).toHaveTextContent(/valid 10-digit/i);
  expect(login).not.toHaveBeenCalled();
});

it("shows the API's own message and clears the PIN when sign-in is refused, then allows a retry", async () => {
  const message = 'Invalid user credentials.';
  const statusMessage = 'Request failed with status code 401';
  const login = vi.spyOn(AuthRepository, 'loginWithPin').mockRejectedValueOnce(new AxiosError(
    statusMessage,
    'ERR_BAD_REQUEST',
    undefined,
    undefined,
    {
      data: { succeeded: false, data: null, message, errors: [{ code: 'Invalid_User', message }] },
      status: 401,
      statusText: 'Unauthorized',
      headers: {},
      config: { headers: new AxiosHeaders() },
    },
  )).mockRejectedValueOnce(new Error('Network unavailable'));

  renderScreen();
  enterPhone('9000000003');
  pressPin('135790');
  expect(await screen.findByRole('alert')).toHaveTextContent(message);
  expect(screen.queryByText(statusMessage)).toBeNull();
  expect(screen.getByRole('group', { name: /0 of 6 digits/ })).toBeInTheDocument();
  expect(handleAuthResponse).not.toHaveBeenCalled();

  pressPin('135791');
  await waitFor(() => expect(login).toHaveBeenCalledTimes(2));
  expect(await screen.findByRole('alert')).toHaveTextContent('Unable to sign in right now. Please try again.');
});
