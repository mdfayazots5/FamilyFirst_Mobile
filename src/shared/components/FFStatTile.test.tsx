import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { FFStatRow, FFStatTile } from './FFStatTile';

describe('FFStatRow (FF-126: compact stats instead of one big card per number)', () => {
  it('lays three tiles side by side on a phone', () => {
    const { container } = render(
      <FFStatRow>
        <FFStatTile value={3} label="Families" />
        <FFStatTile value={1} label="Active" />
        <FFStatTile value={0} label="New today" />
      </FFStatRow>,
    );
    expect((container.firstChild as HTMLElement).className).toContain('grid-cols-3');
    expect(screen.getByText('Families')).toBeTruthy();
  });

  it('uses two columns for two or four tiles', () => {
    const { container } = render(
      <FFStatRow>
        <FFStatTile value={2} label="Grandchildren" />
        <FFStatTile value={5} label="Upcoming events" />
      </FFStatRow>,
    );
    expect((container.firstChild as HTMLElement).className).toContain('grid-cols-2');
  });

  it('renders a tappable tile as a button', () => {
    render(<FFStatTile value={4} label="To approve" onClick={() => undefined} />);
    expect(screen.getByRole('button').textContent).toContain('To approve');
  });
});
