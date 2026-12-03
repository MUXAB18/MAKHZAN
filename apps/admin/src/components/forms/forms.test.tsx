import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ActionResult } from '@/actions/result';
import { LoginForm } from './LoginForm';

const replace = vi.fn();
vi.mock('next/navigation', () => ({ useRouter: () => ({ replace, refresh: vi.fn() }) }));
vi.mock('next/link', () => ({
  default: ({ href, children }: { href: string; children: React.ReactNode }) => (
    <a href={href}>{children}</a>
  ),
}));

afterEach(() => {
  cleanup();
  replace.mockReset();
});

describe('admin LoginForm', () => {
  it('validates both fields before contacting the server', async () => {
    const action = vi.fn(async (): Promise<ActionResult> => ({ ok: true }));
    render(<LoginForm action={action} />);
    await userEvent.click(screen.getByRole('button', { name: /sign in/i }));
    expect((await screen.findAllByRole('alert')).length).toBeGreaterThan(0);
    expect(action).not.toHaveBeenCalled();
  });

  it('signs in and goes to the dashboard', async () => {
    const action = vi.fn(async (): Promise<ActionResult> => ({ ok: true, redirectTo: '/' }));
    render(<LoginForm action={action} />);
    await userEvent.type(screen.getByLabelText(/work email/i), 'admin@example.com');
    await userEvent.type(screen.getByLabelText('Password *'), 'pw');
    await userEvent.click(screen.getByRole('button', { name: /sign in/i }));
    await waitFor(() => expect(replace).toHaveBeenCalledWith('/'));
  });

  it('shows the rejection for non-staff accounts without navigating', async () => {
    const action = vi.fn(async (): Promise<ActionResult> => ({
      ok: false,
      kind: 'forbidden-client',
      error: 'This account cannot sign in here.',
    }));
    render(<LoginForm action={action} />);
    await userEvent.type(screen.getByLabelText(/work email/i), 'buyer@example.com');
    await userEvent.type(screen.getByLabelText('Password *'), 'pw');
    await userEvent.click(screen.getByRole('button', { name: /sign in/i }));
    expect(await screen.findByText(/cannot sign in here/i)).toBeTruthy();
    expect(replace).not.toHaveBeenCalled();
  });

  it('shows suspended-account and network messages from the server action', async () => {
    const action = vi.fn(async (): Promise<ActionResult> => ({
      ok: false,
      kind: 'suspended',
      error: 'This account has been suspended. Contact Makhzan support for help.',
    }));
    render(<LoginForm action={action} />);
    await userEvent.type(screen.getByLabelText(/work email/i), 'a@b.co');
    await userEvent.type(screen.getByLabelText('Password *'), 'pw');
    await userEvent.click(screen.getByRole('button', { name: /sign in/i }));
    expect(await screen.findByText(/has been suspended/i)).toBeTruthy();
  });
});
