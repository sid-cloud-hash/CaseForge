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

  it('keeps library filters on return while refreshing case progress', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('button', { name: /Browse all cases/ }));
    await user.type(screen.getByRole('searchbox', { name: 'Search cases' }), 'closed ticket');
    await user.selectOptions(
      screen.getByRole('combobox', { name: 'Filter by domain' }),
      'Cloud and AI agent audit',
    );
    await user.selectOptions(
      screen.getByRole('combobox', { name: 'Filter by progress' }),
      'not-started',
    );

    expect(window.localStorage).toHaveLength(0);
    expect(screen.getByRole('status')).toHaveTextContent('1 / 4 cases');
    await user.click(screen.getByRole('button', { name: /Open case CF-004/ }));
    await user.click(screen.getByRole('button', { name: /Begin evidence review/ }));
    await user.click(screen.getByRole('button', { name: /Back to case library/ }));

    expect(screen.getByRole('heading', { level: 1, name: 'Case library' })).toHaveFocus();
    expect(screen.getByRole('searchbox', { name: 'Search cases' })).toHaveValue('closed ticket');
    expect(screen.getByRole('combobox', { name: 'Filter by domain' })).toHaveValue(
      'Cloud and AI agent audit',
    );
    expect(screen.getByRole('combobox', { name: 'Filter by progress' })).toHaveValue('not-started');
    expect(screen.getByRole('status')).toHaveTextContent('0 / 4 cases');

    await user.selectOptions(
      screen.getByRole('combobox', { name: 'Filter by progress' }),
      'in-progress',
    );
    expect(screen.getByRole('button', { name: /Resume case CF-004/ })).toBeVisible();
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
