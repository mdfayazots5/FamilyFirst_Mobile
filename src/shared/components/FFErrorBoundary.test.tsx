import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import FFErrorBoundary from './FFErrorBoundary';

const Broken = () => {
  throw new Error('render failed');
};

describe('FFErrorBoundary (one screen error must not blank the app)', () => {
  it('shows a recoverable error state instead of an empty page', () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    render(
      <MemoryRouter>
        <FFErrorBoundary>
          <Broken />
        </FFErrorBoundary>
      </MemoryRouter>,
    );

    expect(screen.getByText('This screen could not open')).toBeTruthy();
    expect(screen.getByText('Try again')).toBeTruthy();
    expect(screen.getByText('Back to home')).toBeTruthy();
    consoleError.mockRestore();
  });
});
