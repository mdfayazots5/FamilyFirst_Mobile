import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import FFStepForm from './FFStepForm';

afterEach(() => cleanup());

function Harness({ onSubmit, onCancel }: { onSubmit: () => void; onCancel: () => void }) {
  const [title, setTitle] = useState('');
  return (
    <FFStepForm
      ariaLabel="Demo form"
      submitLabel="Create"
      onSubmit={onSubmit}
      onCancel={onCancel}
      steps={[
        { title: 'Basics', validate: () => (title.trim() ? null : 'Add a title.'), content: <input aria-label="Title" value={title} onChange={(e) => setTitle(e.target.value)} /> },
        { title: 'Details', content: <p>Second screen</p> },
      ]}
    />
  );
}

it('shows step 1 with Cancel and Next only, and no Save yet', () => {
  render(<Harness onSubmit={vi.fn()} onCancel={vi.fn()} />);
  expect(screen.getByText(/Step 1 of 2 · Basics/)).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Next' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Cancel' })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Create' })).toBeNull();
});

it('blocks Next until the step is valid, then moves to step 2 with Back and one Save', () => {
  const onSubmit = vi.fn();
  render(<Harness onSubmit={onSubmit} onCancel={vi.fn()} />);
  fireEvent.click(screen.getByRole('button', { name: 'Next' }));
  expect(screen.getByText('Add a title.')).toBeInTheDocument();
  expect(screen.getByText(/Step 1 of 2/)).toBeInTheDocument();

  fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'School day' } });
  fireEvent.click(screen.getByRole('button', { name: 'Next' }));
  expect(screen.getByText(/Step 2 of 2 · Details/)).toBeInTheDocument();
  expect(screen.getAllByRole('button', { name: 'Create' })).toHaveLength(1);

  fireEvent.click(screen.getByRole('button', { name: 'Create' }));
  expect(onSubmit).toHaveBeenCalledTimes(1);

  fireEvent.click(screen.getByRole('button', { name: 'Back' }));
  expect(screen.getByText(/Step 1 of 2/)).toBeInTheDocument();
});

it('Cancel on step 1 calls onCancel', () => {
  const onCancel = vi.fn();
  render(<Harness onSubmit={vi.fn()} onCancel={onCancel} />);
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
  expect(onCancel).toHaveBeenCalledTimes(1);
});
