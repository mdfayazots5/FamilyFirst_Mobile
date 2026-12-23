import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { CallState } from '../../core/calls/CallEngine';
import CallLayer, { telHref } from './CallLayer';

const actions = { call: vi.fn(), answer: vi.fn(), decline: vi.fn(), hangUp: vi.fn(), setMuted: vi.fn(), dismiss: vi.fn() };
let state: CallState = { phase: 'idle', muted: false };
vi.mock('../../core/calls/CallProvider', () => ({ useCall: () => ({ state, isSupported: true, ...actions }) }));

beforeEach(() => Object.values(actions).forEach((fn) => fn.mockReset()));
afterEach(() => cleanup());

it('shows nothing when there is no call', () => {
  state = { phase: 'idle', muted: false };
  const { container } = render(<CallLayer />);
  expect(container).toBeEmptyDOMElement();
});

it('rings with Answer and Decline for an incoming call', () => {
  state = { phase: 'incoming', direction: 'in', peerName: 'Asha Rao', muted: false };
  render(<CallLayer />);
  expect(screen.getByRole('dialog', { name: 'Incoming call' })).toBeInTheDocument();
  expect(screen.getByText('Asha Rao')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Answer' }));
  fireEvent.click(screen.getByRole('button', { name: 'Decline' }));
  expect(actions.answer).toHaveBeenCalledTimes(1);
  expect(actions.decline).toHaveBeenCalledTimes(1);
});

it('lets the caller cancel while calling, and mute and end once connected', () => {
  state = { phase: 'calling', direction: 'out', peerName: 'Ravi', muted: false };
  const { rerender } = render(<CallLayer />);
  expect(screen.getByText('Calling…')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Cancel call' }));
  expect(actions.hangUp).toHaveBeenCalledTimes(1);

  state = { phase: 'connected', direction: 'out', peerName: 'Ravi', muted: false, connectedAt: Date.now() };
  rerender(<CallLayer />);
  fireEvent.click(screen.getByRole('button', { name: 'Mute' }));
  expect(actions.setMuted).toHaveBeenCalledWith(true);
  fireEvent.click(screen.getByRole('button', { name: 'End call' }));
  expect(actions.hangUp).toHaveBeenCalledTimes(2);
});

it('shrinks a call into the top pill and opens it again', () => {
  state = { phase: 'connected', direction: 'out', peerName: 'Ravi', muted: false, connectedAt: Date.now() };
  render(<CallLayer />);
  fireEvent.click(screen.getByRole('button', { name: 'Minimise call' }));
  expect(screen.queryByRole('dialog')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'End call' }));
  expect(actions.hangUp).toHaveBeenCalledTimes(1);
  fireEvent.click(screen.getByRole('button', { name: 'Open call' }));
  expect(screen.getByRole('dialog', { name: 'Voice call' })).toBeInTheDocument();
});

it('offers Call by phone when the other person cannot be reached', () => {
  state = { phase: 'ended', endReason: 'unavailable', peerName: 'Ravi', peerPhone: '9000000002', muted: false };
  render(<CallLayer />);
  expect(screen.getByText(/Not reachable right now/)).toBeInTheDocument();
  expect(screen.getByRole('link', { name: /Call by phone/ })).toHaveAttribute('href', 'tel:+919000000002');
  fireEvent.click(screen.getByRole('button', { name: 'Close' }));
  expect(actions.dismiss).toHaveBeenCalledTimes(1);
});

it('does not offer Call by phone after a normal hang-up or a decline', () => {
  state = { phase: 'ended', endReason: 'declined', peerName: 'Ravi', peerPhone: '9000000002', muted: false };
  render(<CallLayer />);
  expect(screen.queryByRole('link', { name: /Call by phone/ })).toBeNull();
});

it('builds a dialer link from a saved number', () => {
  expect(telHref('9000000002')).toBe('tel:+919000000002');
  expect(telHref('+91 90000 00002')).toBe('tel:+919000000002');
  expect(telHref('09000000002')).toBe('tel:+919000000002');
});
