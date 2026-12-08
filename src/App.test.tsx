import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import App from './App';

describe('CaseForge learner entry', () => {
  it('explains the product purpose and presents the first synthetic case', () => {
    render(<App />);

    expect(
      screen.getByRole('heading', {
        level: 1,
        name: "Don't accept the summary. Verify the evidence.",
      }),
    ).toBeInTheDocument();
    expect(screen.getByText('Draft content · Practitioner review pending')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Start the free case/ })).toBeInTheDocument();
  });

  it('opens the investigation briefing from the primary call to action', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('button', { name: /Start the free case/ }));

    expect(
      screen.getByRole('heading', { name: 'Suspicious sign-in, confident AI' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: 'Investigation steps' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Begin evidence review/ })).toBeEnabled();
  });

  it('returns to the overview using the CaseForge brand control', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('button', { name: /Start the free case/ }));
    await user.click(screen.getByRole('button', { name: 'CaseForge home' }));

    expect(
      screen.getByRole('heading', { level: 1, name: /Don't accept the summary/ }),
    ).toBeInTheDocument();
    expect(
      within(screen.getByRole('navigation', { name: 'Primary' })).getByRole('button', {
        name: 'Overview',
      }),
    ).toHaveAttribute('aria-current', 'page');
  });

  it('lists cases in the library and opens one', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('button', { name: /Browse all cases/ }));
    expect(screen.getByRole('heading', { level: 1, name: 'Case library' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /CF-001: Suspicious sign-in/ }));
    expect(
      screen.getByRole('heading', { name: 'Suspicious sign-in, confident AI' }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Back to case library/ }));
    expect(screen.getByRole('heading', { level: 1, name: 'Case library' })).toBeInTheDocument();
  });
});
