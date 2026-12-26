import { beforeEach, describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { TodoChecklistForm } from '@/components/tooling/todo-checklist-form';
import { todoChecklistTool } from '@/domain/registry';

describe('to-do checklist form', () => {
  beforeEach(() => localStorage.clear());

  it('persists tasks in localStorage, formats progress cleanly and allows removing or clearing', async () => {
    const user = userEvent.setup();
    const { unmount } = render(<TodoChecklistForm tool={todoChecklistTool} />);

    await user.type(screen.getByRole('textbox', { name: 'Task' }), 'Send quotation');
    await user.click(screen.getByRole('button', { name: 'Add task' }));

    expect(await screen.findByText('Send quotation')).toBeInTheDocument();
    expect(screen.getByText('0%')).toBeInTheDocument();

    await user.click(screen.getByRole('checkbox'));
    expect(screen.getByText('100%')).toBeInTheDocument();

    unmount();
    render(<TodoChecklistForm tool={todoChecklistTool} />);
    expect(await screen.findByText('Send quotation')).toBeInTheDocument();
    expect(screen.getByText('100%')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Clear completed' }));
    expect(screen.getByText('No tasks yet')).toBeInTheDocument();
  });
});
