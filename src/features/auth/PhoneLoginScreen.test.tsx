import { fireEvent, render, screen } from '@testing-library/react';
import { AxiosError, AxiosHeaders } from 'axios';
import { MemoryRouter } from 'react-router-dom';
import { expect, it, vi } from 'vitest';
import { AuthRepository } from '../../core/repositories/AuthRepository';
import PhoneLoginScreen from './PhoneLoginScreen';

vi.mock('../../core/auth/AuthContext', () => ({
  useAuth: () => ({ handleAuthResponse: vi.fn() }),
}));

it('shows the wrong-password message below the sign-in button and lets the user retry', async () => {
  const message = 'Invalid user credentials.';
  const statusMessage = 'Request failed with status code 401';
  const login = vi.spyOn(AuthRepository, 'loginWithPassword').mockRejectedValueOnce(new AxiosError(
    statusMessage,
    'ERR_BAD_REQUEST',
    undefined,
    undefined,
    {
      data: { succeeded: false, data: null, message, errors: [{ code: 'Invalid_Token', message }] },
      status: 401,
      statusText: 'Unauthorized',
      headers: {},
      config: { headers: new AxiosHeaders() },
    },
  )).mockRejectedValueOnce(new Error('Network unavailable'));

  render(<MemoryRouter><PhoneLoginScreen /></MemoryRouter>);
  fireEvent.change(screen.getByLabelText('Mobile number'), { target: { value: '9000000003' } });
  const password = screen.getByLabelText('Password', { exact: true });
  const submit = screen.getByRole('button', { name: 'Sign in' });
  expect(screen.queryByRole('alert')).toBeNull();
  fireEvent.change(password, { target: { value: 'incorrect' } });
  fireEvent.click(submit);

  const alert = await screen.findByRole('alert');
  expect(alert).toHaveTextContent(message);
  expect(submit.nextElementSibling).toBe(alert);
  expect(screen.queryByText(statusMessage)).toBeNull();
  expect(screen.queryByRole('button', { name: 'Try Again' })).toBeNull();

  expect(submit).toBeEnabled();
  fireEvent.click(submit);
  expect(await screen.findByRole('alert')).toHaveTextContent('Unable to sign in right now. Please try again.');
  expect(login).toHaveBeenCalledTimes(2);
  expect(login).toHaveBeenLastCalledWith('9000000003', '+91', 'incorrect');

  fireEvent.change(password, { target: { value: 'another-password' } });
  expect(screen.queryByRole('alert')).toBeNull();
});
