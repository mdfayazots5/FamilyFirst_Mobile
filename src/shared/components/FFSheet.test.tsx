// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import FFSheet from './FFSheet';

describe('FFSheet', () => {
  afterEach(cleanup);

  it('is a labelled dialog that closes from outside and with Escape', () => {
    const onClose = vi.fn();
    render(<FFSheet label="note editor" onClose={onClose}><p>Body</p></FFSheet>);
    expect(screen.getByRole('dialog', { name: 'note editor' }).textContent).toContain('Body');
    fireEvent.click(screen.getByRole('button', { name: 'Close note editor' }));
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(2);
  });
});
