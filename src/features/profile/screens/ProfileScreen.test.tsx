import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, expect, it, vi } from 'vitest';
import ProfileScreen from './ProfileScreen';

let role = 'ELDER';
vi.mock('../../../core/auth/AuthContext', async (importOriginal) => ({
  ...await importOriginal<typeof import('../../../core/auth/AuthContext')>(),
  useAuth: () => ({ user: { id: 'u1', name: 'Dadi Ji', role, phoneNumber: '+919000000006' }, logout: vi.fn() }),
}));

afterEach(() => cleanup());

it('shows Settings, Change PIN and Log out once, and no Notifications row (the bell is the one place) (FF-176 N5)', () => {
  role = 'ELDER';
  render(<MemoryRouter><ProfileScreen /></MemoryRouter>);
  expect(screen.getByText('Settings')).toBeInTheDocument();
  expect(screen.getByText('Change PIN')).toBeInTheDocument();
  expect(screen.getAllByRole('button', { name: /Log out/ })).toHaveLength(1);
  expect(screen.queryByText('Notifications')).toBeNull();
  expect(screen.getByText('+919000000006')).toBeInTheDocument();
});

it('has no Settings row for the SuperAdmin, whose Settings is the Config tab', () => {
  role = 'SUPER_ADMIN';
  render(<MemoryRouter><ProfileScreen /></MemoryRouter>);
  expect(screen.queryByText('Settings')).toBeNull();
  expect(screen.getByText('Change PIN')).toBeInTheDocument();
});
