import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { AxiosError, AxiosHeaders } from 'axios';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { AuthRepository } from '../../../core/repositories/AuthRepository';
import ChangePinScreen from './ChangePinScreen';

const renderScreen = () => render(
  <MemoryRouter initialEntries={['/profile/pin']}>
    <Routes>
      <Route path="/profile/pin" element={<ChangePinScreen />} />
      <Route path="/profile" element={<p>Profile page</p>} />
    </Routes>
  </MemoryRouter>,
);
const fill = (current: string, next: string, repeat = next) => {
  const inputs = document.querySelectorAll('input[type="password"]');
  fireEvent.change(inputs[0], { target: { value: current } });
  fireEvent.change(inputs[1], { target: { value: next } });
  fireEvent.change(inputs[2], { target: { value: repeat } });
  fireEvent.click(screen.getByRole('button', { name: 'Save PIN' }));
};

beforeEach(() => vi.restoreAllMocks());
afterEach(() => cleanup());

it('changes the PIN with six digits and returns to Profile', async () => {
  const setPin = vi.spyOn(AuthRepository, 'setPin').mockResolvedValue();
  renderScreen();
  fill('258014', '480213');
  await waitFor(() => expect(setPin).toHaveBeenCalledWith('480213', '258014'));
  expect(await screen.findByText('Profile page')).toBeInTheDocument();
});

it('states the once-in-24-hours rule', () => {
  renderScreen();
  expect(screen.getByText(/once in 24 hours/i)).toBeInTheDocument();
});

it.each([
  ['258014', '4802', '4802', /exactly 6 digits/i],
  ['258014', '111111', '111111', /two different digits/i],
  ['258014', '123456', '123456', /plain sequence/i],
  ['258014', '480213', '480214', /do not match/i],
  ['258014', '258014', '258014', /different from your current/i],
  ['2580', '480213', '480213', /current 6-digit/i],
])('refuses a bad PIN before calling the API (%s -> %s)', (current, next, repeat, message) => {
  const setPin = vi.spyOn(AuthRepository, 'setPin');
  renderScreen();
  fill(current, next, repeat);
  expect(screen.getByText(message)).toBeInTheDocument();
  expect(setPin).not.toHaveBeenCalled();
});

it('shows the API message when the once-a-day limit is reached and stays on the page', async () => {
  const message = 'You can change your PIN once in 24 hours. You can change it again after 4:10 PM on 24 Dec (IST).';
  vi.spyOn(AuthRepository, 'setPin').mockRejectedValue(new AxiosError('bad', 'ERR_BAD_REQUEST', undefined, undefined, {
    data: { succeeded: false, data: null, message: 'Validation failed', errors: [{ code: 'Validation', message }] },
    status: 400, statusText: 'Bad Request', headers: {}, config: { headers: new AxiosHeaders() },
  }));
  renderScreen();
  fill('258014', '480213');
  expect(await screen.findByText(message)).toBeInTheDocument();
  expect(screen.queryByText('Profile page')).toBeNull();
});
