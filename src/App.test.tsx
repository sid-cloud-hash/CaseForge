import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App';

// The step lives in the URL hash, which jsdom keeps between tests.
beforeEach(() => {
  window.history.replaceState(null, '', '/');
});

async function goToHash(hash: string) {
  await act(async () => {
    window.location.hash = hash;
    await new Promise((resolve) => window.addEventListener('hashchange', resolve, { once: true }));
  });
}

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
    const confirm = vi.spyOn(window, 'confirm');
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
    expect(confirm).not.toHaveBeenCalled();
  });

  it('asks before discarding in-progress work when leaving the case', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('button', { name: /Start the free case/ }));
    await user.click(screen.getByRole('button', { name: /Begin evidence review/ }));
    await user.click(screen.getByRole('button', { name: /Continue to claim audit/ }));
    const group = screen.getByRole('radiogroup', { name: 'Evidence classification for CLM-01' });
    await user.click(within(group).getByRole('radio', { name: /^Supported/ }));

    await user.click(screen.getByRole('button', { name: 'CaseForge home' }));
    await user.click(screen.getByRole('button', { name: 'Overview' }));
    await user.click(screen.getByRole('button', { name: /Back to CaseForge/ }));
    await user.click(screen.getByRole('link', { name: 'Method' }));
    expect(confirm).toHaveBeenCalledTimes(4);
    expect(screen.getByText('1 / 5 decisions')).toBeInTheDocument();

    confirm.mockReturnValue(true);
    await user.click(screen.getByRole('button', { name: 'Overview' }));
    expect(
      screen.getByRole('heading', { level: 1, name: /Don't accept the summary/ }),
    ).toBeInTheDocument();
  });
});

describe('CaseForge landing preview', () => {
  it('derives the case preview from the registered case data', () => {
    render(<App />);
    const preview = screen.getByRole('complementary', { name: 'Case 001 preview' });

    expect(within(preview).getByText('Suspicious sign-in, confident AI')).toBeInTheDocument();
    expect(preview).toHaveTextContent('14Evidence records05Claims to review25Minutes estimated');
    expect(
      within(preview).getByText('“Exactly 423 CRM records were exfiltrated.”'),
    ).toBeInTheDocument();
  });
});

describe('Hash step URLs', () => {
  it('mirrors the step in the hash and title, and follows hash changes', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('button', { name: /Start the free case/ }));
    expect(window.location.hash).toBe('#/cases/CF-001/brief');
    expect(document.title).toBe('Brief — CF-001 — CaseForge');
    await user.click(screen.getByRole('button', { name: /Begin evidence review/ }));
    expect(window.location.hash).toBe('#/cases/CF-001/evidence');
    expect(document.title).toBe('Evidence — CF-001 — CaseForge');

    await goToHash('#/cases/CF-001/brief');
    expect(screen.getByRole('heading', { name: 'Start with what is known.' })).toBeInTheDocument();
    // Feedback is not available before submission: fall back to the furthest open step.
    await goToHash('#/cases/CF-001/results');
    expect(screen.getByRole('heading', { name: 'Explore the evidence pack.' })).toBeInTheDocument();
    expect(window.location.hash).toBe('#/cases/CF-001/evidence');

    await goToHash('#/');
    expect(
      screen.getByRole('heading', { level: 1, name: /Don't accept the summary/ }),
    ).toBeInTheDocument();
  });

  it('opens a deep link at the case brief because nothing survives a reload', () => {
    window.history.replaceState(null, '', '/#/cases/CF-001/report');
    render(<App />);

    expect(screen.getByRole('heading', { name: 'Start with what is known.' })).toBeInTheDocument();
    expect(window.location.hash).toBe('#/cases/CF-001/brief');
  });

  it('confirms before a hash change leaves a case with work, and restores the URL if declined', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('button', { name: /Start the free case/ }));
    await user.click(screen.getByRole('button', { name: /Begin evidence review/ }));
    await user.type(
      screen.getByLabelText('Your initial read (before you see the AI summary)'),
      'Draft',
    );
    await goToHash('#/');

    expect(confirm).toHaveBeenCalledOnce();
    expect(screen.getByRole('heading', { name: 'Explore the evidence pack.' })).toBeInTheDocument();
    expect(window.location.hash).toBe('#/cases/CF-001/evidence');
  });
});
