import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import * as case001 from '../../cases/case-001';
import Investigation from './Investigation';

async function submitExpectedDecisions(user: ReturnType<typeof userEvent.setup>) {
  const labels = [
    ['CLM-01', 'Supported'],
    ['CLM-02', 'Contradicted'],
    ['CLM-03', 'Not established'],
    ['CLM-04', 'Not established'],
    ['CLM-05', 'Not established'],
  ];

  for (const [claimId, label] of labels) {
    const group = screen.getByRole('radiogroup', {
      name: `Evidence classification for ${claimId}`,
    });
    await user.click(within(group).getByRole('radio', { name: new RegExp(`^${label}`) }));
  }
}

beforeEach(() => {
  window.history.replaceState(null, '', '/');
});

// jsdom has no modal dialog support; the browser behaviour is covered in E2E.
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
    this.setAttribute('open', '');
  };
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
    this.removeAttribute('open');
    this.dispatchEvent(new Event('close'));
  };
});

describe('Case 001 investigation workflow', () => {
  it('shows the synthetic case brief and its learning objectives', () => {
    render(<Investigation {...case001} onBack={() => undefined} />);

    expect(screen.getByText('Scenario briefing')).toBeInTheDocument();
    expect(
      screen.getByText(/All people, organisations, systems, records, and events/),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Begin evidence review/ })).toBeEnabled();
  });

  it('keeps reached steps available after going back with the stepper', async () => {
    const user = userEvent.setup();
    render(<Investigation {...case001} onBack={() => undefined} />);
    const stepper = screen.getByRole('navigation', { name: 'Investigation steps' });
    const stepButton = (label: string) =>
      within(stepper).getByRole('button', { name: new RegExp(`${label}$`) });

    await user.click(screen.getByRole('button', { name: /Begin evidence review/ }));
    await user.click(screen.getByRole('button', { name: /Continue to claim audit/ }));
    await user.click(stepButton('Brief'));

    expect(stepButton('Evidence')).toBeEnabled();
    expect(stepButton('Claim audit')).toBeEnabled();
    expect(stepButton('Feedback')).toBeDisabled();

    await user.click(stepButton('Claim audit'));
    await submitExpectedDecisions(user);
    await user.click(screen.getByRole('button', { name: /Check my analysis/ }));
    await user.click(screen.getByRole('button', { name: /Build your analyst report/ }));
    await user.click(stepButton('Evidence'));

    expect(stepButton('Claim audit')).toBeEnabled();
    expect(stepButton('Feedback')).toBeEnabled();
    expect(stepButton('Report')).toBeEnabled();
  });

  it('allows evidence search and exposes record limitations', async () => {
    const user = userEvent.setup();
    render(<Investigation {...case001} onBack={() => undefined} />);

    await user.click(screen.getByRole('button', { name: /Begin evidence review/ }));
    expect(document.activeElement).toBe(
      screen.getByRole('heading', { name: 'Explore the evidence pack.' }),
    );
    const search = screen.getByRole('searchbox', { name: 'Search evidence records' });

    await user.type(search, 'JOB-7712');

    expect(screen.getByRole('button', { name: /EVT-1050/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /EVT-1051/ })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /EVT-1051/ }));
    expect(
      screen.getByText(/eventual outcome after the supplied observation window/i),
    ).toBeInTheDocument();
    const announcement = screen.getByText(/^Showing EVT-1051, /);
    expect(announcement).toHaveAttribute('aria-live', 'polite');
    expect(document.querySelector('.evidence-detail')).not.toHaveAttribute('aria-live');
  });

  it('asks for resubmission after decisions change following feedback', async () => {
    const user = userEvent.setup();
    render(<Investigation {...case001} onBack={() => undefined} />);

    await user.click(screen.getByRole('button', { name: /Begin evidence review/ }));
    await user.click(screen.getByRole('button', { name: /Continue to claim audit/ }));
    await submitExpectedDecisions(user);
    expect(screen.queryByText(/Decisions changed/)).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Check my analysis/ }));

    const stepper = screen.getByRole('navigation', { name: 'Investigation steps' });
    await user.click(within(stepper).getByRole('button', { name: /Claim audit$/ }));
    const group = screen.getByRole('radiogroup', { name: 'Evidence classification for CLM-01' });
    await user.click(within(group).getByRole('radio', { name: /^Contradicted/ }));
    expect(within(group).getByRole('radio', { name: /^Contradicted/ })).toBeChecked();
    expect(within(group).getByRole('radio', { name: /^Supported/ })).not.toBeChecked();

    expect(
      screen.getByText('Decisions changed — resubmit to refresh feedback.'),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Check my analysis/ }));
    expect(screen.getByText(/You matched 4 of 5/)).toBeInTheDocument();
  });

  it('requires all five claims to be classified before revealing feedback', async () => {
    const user = userEvent.setup();
    render(<Investigation {...case001} onBack={() => undefined} />);

    await user.click(screen.getByRole('button', { name: /Begin evidence review/ }));
    await user.click(screen.getByRole('button', { name: /Continue to claim audit/ }));

    expect(screen.getByText('Automated triage draft')).toBeInTheDocument();
    expect(screen.queryByText(/Your label:/)).not.toBeInTheDocument();

    const submit = screen.getByRole('button', { name: /Check my analysis/ });
    expect(submit).toBeDisabled();

    await submitExpectedDecisions(user);
    expect(submit).toBeEnabled();
    await user.click(submit);

    expect(
      screen.getByRole('heading', { name: 'Review the reasoning, not just the score.' }),
    ).toBeInTheDocument();
    expect(screen.getByText('100')).toBeInTheDocument();
    expect(screen.getAllByText(/Expected:/)).toHaveLength(5);
    expect(screen.getAllByText('Why the other labels are weaker')).toHaveLength(5);

    const alternativeSummaries = screen.getAllByText('Why the other labels are weaker');
    await user.click(alternativeSummaries.at(2)!);
    expect(
      screen.getByText(
        /“Supported” confuses a configured forwarding action with proof that the action occurred/i,
      ),
    ).toBeInTheDocument();
  });

  it('clears decisions on retry and report notes on reset', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true);
    const user = userEvent.setup();
    render(<Investigation {...case001} onBack={() => undefined} />);

    await user.click(screen.getByRole('button', { name: /Begin evidence review/ }));
    await user.click(screen.getByRole('button', { name: /Continue to claim audit/ }));
    await submitExpectedDecisions(user);
    await user.click(screen.getByRole('button', { name: /Check my analysis/ }));
    await user.click(screen.getByRole('button', { name: /Try the case again/ }));

    await user.click(screen.getByRole('button', { name: /Begin evidence review/ }));
    await user.click(screen.getByRole('button', { name: /Continue to claim audit/ }));
    expect(screen.getByText('0 / 5 decisions')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Check my analysis/ })).toBeDisabled();

    await submitExpectedDecisions(user);
    await user.click(screen.getByRole('button', { name: /Check my analysis/ }));
    await user.click(screen.getByRole('button', { name: /Build your analyst report/ }));
    await user.type(screen.getByLabelText('Findings and rationale'), 'Temporary learner notes');
    await user.click(screen.getByRole('button', { name: /Reset this practice case/ }));

    await user.click(screen.getByRole('button', { name: /Begin evidence review/ }));
    await user.click(screen.getByRole('button', { name: /Continue to claim audit/ }));
    await submitExpectedDecisions(user);
    await user.click(screen.getByRole('button', { name: /Check my analysis/ }));
    await user.click(screen.getByRole('button', { name: /Build your analyst report/ }));

    expect(screen.getByLabelText('Findings and rationale')).toHaveValue('');
    expect(screen.queryByText('Temporary learner notes')).not.toBeInTheDocument();
    expect(confirm).toHaveBeenCalledTimes(2);
  });

  it('keeps work when the learner cancels a reset, and warns before unload', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    const onWorkChange = vi.fn();
    const user = userEvent.setup();
    render(<Investigation {...case001} onBack={() => undefined} onWorkChange={onWorkChange} />);

    const unload = () => {
      const event = new Event('beforeunload', { cancelable: true });
      window.dispatchEvent(event);
      return event.defaultPrevented;
    };
    expect(unload()).toBe(false);
    expect(onWorkChange).toHaveBeenLastCalledWith(false);

    await user.click(screen.getByRole('button', { name: /Begin evidence review/ }));
    await user.click(screen.getByRole('button', { name: /Continue to claim audit/ }));
    await submitExpectedDecisions(user);
    expect(onWorkChange).toHaveBeenLastCalledWith(true);
    expect(unload()).toBe(true);

    await user.click(screen.getByRole('button', { name: /Check my analysis/ }));
    await user.click(screen.getByRole('button', { name: /Try the case again/ }));
    expect(confirm).toHaveBeenCalledOnce();
    expect(screen.getByText(/You matched 5 of 5/)).toBeInTheDocument();
  });

  it("builds a local report preview with the learner's own reasoning", async () => {
    const user = userEvent.setup();
    render(<Investigation {...case001} onBack={() => undefined} />);

    await user.click(screen.getByRole('button', { name: /Begin evidence review/ }));
    await user.click(screen.getByRole('button', { name: /Continue to claim audit/ }));
    await submitExpectedDecisions(user);
    await user.click(screen.getByRole('button', { name: /Check my analysis/ }));
    await user.click(screen.getByRole('button', { name: /Build your analyst report/ }));

    await user.type(
      screen.getByLabelText('Findings and rationale'),
      'The records do not establish transfer completion.',
    );

    expect(screen.getByRole('region', { name: 'Report preview' })).toHaveTextContent(
      'The records do not establish transfer completion.',
    );

    await user.clear(screen.getByLabelText('Findings and rationale'));
    await user.type(
      screen.getByLabelText('Findings and rationale'),
      '<img src=x onerror=alert(1)>',
    );
    const escapedHtml = '\\<img src=x onerror=alert(1)\\>';
    expect(screen.getByRole('region', { name: 'Report preview' })).toHaveTextContent(escapedHtml);
    expect(screen.getByRole('region', { name: 'Report preview' }).querySelector('img')).toBeNull();
    expect(screen.getByText(/generated and downloaded in this browser/)).toBeInTheDocument();
  });

  it('strips bidi and zero-width control characters from exported text', async () => {
    const user = userEvent.setup();
    render(<Investigation {...case001} onBack={() => undefined} />);

    await user.click(screen.getByRole('button', { name: /Begin evidence review/ }));
    await user.click(screen.getByRole('button', { name: /Continue to claim audit/ }));
    await submitExpectedDecisions(user);
    await user.click(screen.getByRole('button', { name: /Check my analysis/ }));
    await user.click(screen.getByRole('button', { name: /Build your analyst report/ }));

    const controls = [0x200b, 0x200f, 0x202a, 0x202e, 0x2066, 0x2069, 0xfeff]
      .map((code) => String.fromCharCode(code))
      .join('');
    const findings = screen.getByLabelText('Findings and rationale');
    await user.click(findings);
    await user.paste(`safe${controls}text https://example.test/a`);

    const preview = screen.getByRole('region', { name: 'Report preview' }).textContent ?? '';
    expect(preview).toContain('safetext https://example.test/a');
    expect(preview).not.toMatch(/[\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/);
  });
});

describe('Learner evidence citations', () => {
  it('cites evidence in a drawer, returns focus, and shows unscored feedback', async () => {
    const onWorkChange = vi.fn();
    const user = userEvent.setup();
    render(<Investigation {...case001} onBack={() => undefined} onWorkChange={onWorkChange} />);

    await user.click(screen.getByRole('button', { name: /Begin evidence review/ }));
    await user.click(screen.getByRole('button', { name: /Continue to claim audit/ }));
    const trigger = screen.getByRole('button', { name: 'View evidence for CLM-01' });
    await user.click(trigger);

    const drawer = screen.getByRole('dialog', { name: 'Evidence for CLM-01' });
    await user.click(within(drawer).getByRole('checkbox', { name: 'Cite for CLM-01: EVT-1045' }));
    await user.click(within(drawer).getByRole('checkbox', { name: 'Cite for CLM-01: EVT-1041' }));
    expect(onWorkChange).toHaveBeenLastCalledWith(true);
    await user.click(within(drawer).getByRole('button', { name: 'Close' }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
    expect(screen.getByText('Your evidence: EVT-1041, EVT-1045')).toBeInTheDocument();

    await submitExpectedDecisions(user);
    await user.click(screen.getByRole('button', { name: /Check my analysis/ }));
    expect(screen.getByText('100')).toBeInTheDocument();
    const card = screen.getByText('CLM-01').closest('article')!;
    expect(card).toHaveTextContent('You cited: EVT-1041, EVT-1045');
    expect(card).toHaveTextContent('You also cited: EVT-1045.');
    expect(card).not.toHaveTextContent(/wrong/i);
    expect(screen.getAllByText('You cited:')).toHaveLength(5);
    expect(screen.getAllByText('None cited')).toHaveLength(4);

    await user.click(screen.getByRole('button', { name: /Build your analyst report/ }));
    expect(screen.getByRole('region', { name: 'Report preview' })).toHaveTextContent(
      'Your evidence: EVT-1041, EVT-1045',
    );
  });

  it('asks before discarding citations and clears them on reset', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true);
    const user = userEvent.setup();
    render(<Investigation {...case001} onBack={() => undefined} />);

    await user.click(screen.getByRole('button', { name: /Begin evidence review/ }));
    await user.click(screen.getByRole('button', { name: /Continue to claim audit/ }));
    await user.click(screen.getByRole('button', { name: 'View evidence for CLM-02' }));
    await user.click(screen.getByRole('checkbox', { name: 'Cite for CLM-02: EVT-1047' }));
    await user.click(screen.getByRole('button', { name: 'Close' }));
    await submitExpectedDecisions(user);
    await user.click(screen.getByRole('button', { name: /Check my analysis/ }));
    await user.click(screen.getByRole('button', { name: /Try the case again/ }));
    expect(confirm).toHaveBeenCalledOnce();

    await user.click(screen.getByRole('button', { name: /Begin evidence review/ }));
    await user.click(screen.getByRole('button', { name: /Continue to claim audit/ }));
    expect(screen.getAllByText('No evidence cited')).toHaveLength(5);
  });
});

describe('Initial read and AI agreement', () => {
  it('keeps an optional initial read for the export and summarises AI agreement', async () => {
    const onWorkChange = vi.fn();
    const user = userEvent.setup();
    render(<Investigation {...case001} onBack={() => undefined} onWorkChange={onWorkChange} />);

    await user.click(screen.getByRole('button', { name: /Begin evidence review/ }));
    expect(screen.queryByText('Automated triage draft')).not.toBeInTheDocument();
    const initialRead = screen.getByLabelText('Your initial read (before you see the AI summary)');
    expect(initialRead).toHaveAttribute('maxLength', '3000');
    await user.type(initialRead, 'Password spray, then MFA approval?');
    expect(onWorkChange).toHaveBeenLastCalledWith(true);

    await user.click(screen.getByRole('button', { name: /Continue to claim audit/ }));
    await submitExpectedDecisions(user);
    await user.click(screen.getByRole('button', { name: /Check my analysis/ }));
    expect(screen.getByText(/AI agreement:/).closest('p')).toHaveTextContent(
      'AI agreement: you accepted 1 of 5 simulated triage claims and overrode 4. The answer key accepts 1 and overrides 4. Informational only; not scored.',
    );

    await user.click(screen.getByRole('button', { name: /Build your analyst report/ }));
    expect(screen.getByRole('region', { name: 'Report preview' })).toHaveTextContent(
      '## Initial read (before AI summary) Password spray, then MFA approval?',
    );
  });

  it('does not require an initial read to continue', async () => {
    const user = userEvent.setup();
    render(<Investigation {...case001} onBack={() => undefined} />);

    await user.click(screen.getByRole('button', { name: /Begin evidence review/ }));
    await user.click(screen.getByRole('button', { name: /Continue to claim audit/ }));
    expect(screen.getByText('Automated triage draft')).toBeInTheDocument();
  });
});

describe('Triage failure-mode labels', () => {
  it('shows each claim’s failure mode only after submission', async () => {
    const user = userEvent.setup();
    render(<Investigation {...case001} onBack={() => undefined} />);

    await user.click(screen.getByRole('button', { name: /Begin evidence review/ }));
    await user.click(screen.getByRole('button', { name: /Continue to claim audit/ }));
    await submitExpectedDecisions(user);
    expect(screen.queryByText(/Triage pattern:/)).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Check my analysis/ }));
    expect(screen.getAllByText(/^Triage pattern:/)).toHaveLength(5);
    expect(screen.getByText('Triage pattern: Outcome inversion')).toBeInTheDocument();
  });
});
