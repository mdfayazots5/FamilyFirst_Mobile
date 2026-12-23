import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { AdminRepository } from '../repositories/AdminRepository';
import { AdminAddFamilyScreen, AdminFamilyAdminPinScreen } from './AdminFamilyScreens';

beforeEach(() => vi.restoreAllMocks());
afterEach(() => cleanup());

const renderAdd = () => render(
  <MemoryRouter initialEntries={['/admin/families/new']}>
    <Routes>
      <Route path="/admin/families/new" element={<AdminAddFamilyScreen />} />
      <Route path="/admin/families" element={<p>Families list</p>} />
    </Routes>
  </MemoryRouter>,
);

const fillAdd = (pin: string, phone = '9222222222') => {
  fireEvent.change(screen.getByLabelText('Family name'), { target: { value: 'QA Rao Family' } });
  fireEvent.change(screen.getByLabelText('City'), { target: { value: 'Pune' } });
  fireEvent.change(screen.getByLabelText('Administrator name'), { target: { value: 'Ravi Rao' } });
  fireEvent.change(screen.getByLabelText('Administrator mobile'), { target: { value: phone } });
  fireEvent.change(screen.getByLabelText(/First PIN/), { target: { value: pin } });
  fireEvent.click(screen.getByRole('button', { name: 'Add family' }));
};

it('adds a family with its administrator and first PIN, then reminds to share the PIN (FF-174)', async () => {
  const create = vi.spyOn(AdminRepository, 'createFamily').mockResolvedValue({ familyId: 'f1', familyName: 'QA Rao Family', adminName: 'Ravi Rao' });
  renderAdd();
  fillAdd('482913');
  await waitFor(() => expect(create).toHaveBeenCalledWith({ familyName: 'QA Rao Family', city: 'Pune', adminName: 'Ravi Rao', adminPhone: '9222222222', pin: '482913' }));
  expect(await screen.findByText('QA Rao Family has been added')).toBeInTheDocument();
  expect(screen.getByText(/Share the 6-digit PIN you set with Ravi Rao/)).toBeInTheDocument();
});

it.each([
  ['1234', '9222222222', /exactly 6 digits/i],
  ['111111', '9222222222', /two different digits/i],
  ['482913', '12345', /valid 10-digit/i],
])('refuses a bad PIN or number before calling the API (%s, %s)', async (pin, phone, message) => {
  const create = vi.spyOn(AdminRepository, 'createFamily');
  renderAdd();
  fillAdd(pin, phone);
  expect(await screen.findByText(message)).toBeInTheDocument();
  expect(create).not.toHaveBeenCalled();
});

it('resets the FamilyAdmin PIN with two matching six-digit entries', async () => {
  const reset = vi.spyOn(AdminRepository, 'setFamilyAdminPin').mockResolvedValue();
  render(
    <MemoryRouter initialEntries={['/admin/families/f1/admin-pin']}>
      <Routes>
        <Route path="/admin/families/:familyId/admin-pin" element={<AdminFamilyAdminPinScreen />} />
        <Route path="/admin/families/:familyId" element={<p>Family details</p>} />
      </Routes>
    </MemoryRouter>,
  );
  fireEvent.change(screen.getByLabelText('New PIN'), { target: { value: '482913' } });
  fireEvent.change(screen.getByLabelText('Confirm PIN'), { target: { value: '482914' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save PIN' }));
  expect(await screen.findByText(/do not match/i)).toBeInTheDocument();
  expect(reset).not.toHaveBeenCalled();

  fireEvent.change(screen.getByLabelText('Confirm PIN'), { target: { value: '482913' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save PIN' }));
  await waitFor(() => expect(reset).toHaveBeenCalledWith('f1', '482913'));
  expect(await screen.findByText('Family details')).toBeInTheDocument();
});
