import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { case001 } from '../../cases/case-001/case';
import { exportAttempt, newAttempt, saveAttempt, storageKey } from './attempt';
import Investigation from './Investigation';

const view = () => <Investigation casePackage={case001} onBack={() => undefined} />;

async function citeExpectedEvidence(user: ReturnType<typeof userEvent.setup>) {
  for (const answer of case001.answerKey) {
    await user.click(screen.getByText(new RegExp(`^Cite evidence for ${answer.claimId}`)));
    for (const evidenceId of answer.evidenceIds) {
      const picker = screen
        .getByText(new RegExp(`^Cite evidence for ${answer.claimId}`))
        .closest('details');
      if (!picker) throw new Error(`No citation picker for ${answer.claimId}`);
      await user.click(
        within(picker).getByRole('checkbox', {
          name: new RegExp(evidenceId),
        }),
      );
    }
  }
}

async function submitExpectedDecisions(user: ReturnType<typeof userEvent.setup>) {
  const labels = [
    ['CLM-01', 'Supported'],
    ['CLM-02', 'Contradicted'],
    ['CLM-03', 'Not established'],
    ['CLM-04', 'Not established'],
    ['CLM-05', 'Not established'],
  ];

  for (const [claimId, label] of labels) {
    const group = screen.getByRole('group', {
      name: `Evidence classification for ${claimId}`,
    });
    await user.click(within(group).getByRole('button', { name: new RegExp(`^${label}`) }));
  }
}

function startWithReport(rememberReport: boolean) {
  const attempt = newAttempt(case001);
  attempt.step = 'report';
  attempt.isSubmitted = true;
  attempt.rememberReport = rememberReport;
  for (const answer of case001.answerKey) {
    attempt.decisions[answer.claimId] = answer.expectedDecision;
  }
  expect(saveAttempt(case001, attempt)).toBe(true);
}

describe('Case 001 investigation workflow', () => {
  it('shows the synthetic case brief and its learning objectives', () => {
    render(view());

    expect(screen.getByText('Scenario briefing')).toBeInTheDocument();
    expect(
      screen.getByText(/All people, organisations, systems, records, and events/),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Begin evidence review/ })).toBeEnabled();
  });

  it('keeps evidence filters between the evidence pack and claim audit without saving them', async () => {
    window.localStorage.clear();
    const user = userEvent.setup();
    render(view());
    await user.click(screen.getByRole('button', { name: /Begin evidence review/ }));
    const filters = () => ({
      search: screen.getByRole('searchbox', { name: 'Search evidence records' }),
      source: screen.getByRole('combobox', { name: 'Filter by source system' }),
      order: screen.getByRole('combobox', { name: 'Sort by time' }),
    });
    const record = case001.evidence[0];
    if (record === undefined) {
      throw new Error('Case 001 requires a fixture evidence record.');
    }
    await user.type(filters().search, record.id);
    await user.selectOptions(filters().source, record.sourceSystem);
    await user.selectOptions(filters().order, 'newest');
    await user.click(screen.getByRole('button', { name: /Continue to claim audit/ }));

    expect(filters().search).toHaveValue(record.id);
    expect(filters().source).toHaveValue(record.sourceSystem);
    expect(filters().order).toHaveValue('newest');
    await user.click(screen.getByRole('button', { name: /✓\s*Evidence/ }));
    expect(filters().search).toHaveValue(record.id);
    expect(window.localStorage.getItem(storageKey(case001))).not.toContain('sourceFilter');
    expect(window.localStorage.getItem(storageKey(case001))).not.toContain('newest');
    window.localStorage.clear();
  });

  it('allows evidence search and exposes record limitations', async () => {
    const user = userEvent.setup();
    render(view());

    await user.click(screen.getByRole('button', { name: /Begin evidence review/ }));
    expect(document.activeElement).toBe(
      screen.getByRole('heading', { name: 'Explore the evidence pack.' }),
    );
    const search = screen.getByRole('searchbox', {
      name: 'Search evidence records',
    });

    await user.type(search, 'JOB-7712');

    expect(screen.getByRole('button', { name: /EVT-1050/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /EVT-1051/ })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /EVT-1051/ }));
    expect(
      screen.getByText(/eventual outcome after the supplied observation window/i),
    ).toBeInTheDocument();
  });

  it('requires all five claims to be classified before revealing feedback', async () => {
    const user = userEvent.setup();
    render(view());

    await user.click(screen.getByRole('button', { name: /Begin evidence review/ }));
    await user.click(screen.getByRole('button', { name: /Continue to claim audit/ }));

    expect(screen.getByText('Automated triage draft')).toBeInTheDocument();
    expect(screen.queryByText(/Your label:/)).not.toBeInTheDocument();

    const submit = screen.getByRole('button', { name: /Check my analysis/ });
    expect(submit).toBeDisabled();

    await submitExpectedDecisions(user);
    expect(submit).toBeEnabled();
    await citeExpectedEvidence(user);
    await user.click(submit);

    expect(
      screen.getByRole('heading', {
        name: 'Review the reasoning, not just the score.',
      }),
    ).toBeInTheDocument();
    expect(screen.getByText('100')).toBeInTheDocument();
    expect(screen.getAllByText(/Expected:/)).toHaveLength(5);
    expect(screen.getAllByText('Why the other labels are weaker')).toHaveLength(5);

    const alternativeSummaries = screen.getAllByText('Why the other labels are weaker');
    const thirdSummary = alternativeSummaries.at(2);
    if (!thirdSummary) throw new Error('Expected at least three alternative summaries');
    await user.click(thirdSummary);
    expect(
      screen.getByText(
        /“Supported” confuses a configured forwarding action with proof that the action occurred/i,
      ),
    ).toBeInTheDocument();
  });

  it('preserves the current report and allows retry when deleting a case fails', async () => {
    const user = userEvent.setup();
    render(view());
    await user.click(screen.getByRole('button', { name: /Begin evidence review/ }));
    await user.click(screen.getByRole('button', { name: /Continue to claim audit/ }));
    await submitExpectedDecisions(user);
    await user.click(screen.getByRole('button', { name: /Check my analysis/ }));
    await user.click(screen.getByRole('button', { name: /Build your analyst report/ }));
    await user.type(screen.getByLabelText('Findings and rationale'), 'Unsaved observation');
    const key = storageKey(case001);
    const saved = window.localStorage.getItem(key);
    expect(saved).toBeTruthy();
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementationOnce(() => {
      throw new Error('Storage access denied');
    });
    const reset = screen.getByRole('button', { name: /Reset this practice case/ });
    await user.click(reset);
    expect(screen.getByLabelText('Findings and rationale')).toHaveValue('Unsaved observation');
    expect(screen.getByText(/Could not delete saved progress/)).toBeVisible();
    expect(window.localStorage.getItem(key)).toBe(saved);
    await user.click(reset);
    expect(window.localStorage.getItem(key)).toBeNull();
    expect(screen.getByText('Scenario briefing')).toBeVisible();
  });

  it('clears decisions on retry and report notes on reset', async () => {
    const user = userEvent.setup();
    render(view());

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
  });

  it("builds a local report preview with the learner's own reasoning", async () => {
    const user = userEvent.setup();
    render(view());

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
    expect(
      screen.getByRole('checkbox', { name: 'Keep report text on this device' }),
    ).not.toBeChecked();
  });

  it('awards label points without citation points when no evidence is cited', async () => {
    const user = userEvent.setup();
    render(view());

    await user.click(screen.getByRole('button', { name: /Begin evidence review/ }));
    await user.click(screen.getByRole('button', { name: /Continue to claim audit/ }));
    await submitExpectedDecisions(user);
    await user.click(screen.getByRole('button', { name: /Check my analysis/ }));

    expect(screen.getByText('70')).toBeInTheDocument();
    expect(screen.getAllByText(/No relevant record cited/)).toHaveLength(5);
    await user.click(screen.getByRole('button', { name: /Build your analyst report/ }));
    const preview = screen.getByRole('region', { name: 'Report preview' });
    expect(preview).toHaveTextContent('Exercise score: 70/100');
    expect(preview).toHaveTextContent('Evidence cited by analyst: None');
    expect(preview).toHaveTextContent('Practice rubric: 14/20 points');
    expect(preview).toHaveTextContent(/Citation feedback: No relevant record cited/);
  });

  it('restores decisions and report notes after the page is reopened', async () => {
    const user = userEvent.setup();
    const { unmount } = render(view());

    await user.click(screen.getByRole('button', { name: /Begin evidence review/ }));
    await user.click(screen.getByRole('button', { name: /Continue to claim audit/ }));
    await submitExpectedDecisions(user);
    await user.click(screen.getByRole('button', { name: /Check my analysis/ }));
    await user.click(screen.getByRole('button', { name: /Build your analyst report/ }));
    await user.click(screen.getByRole('checkbox', { name: 'Keep report text on this device' }));
    await user.type(screen.getByLabelText('Findings and rationale'), 'Saved learner note');
    unmount();

    render(view());

    expect(screen.getByLabelText('Findings and rationale')).toHaveValue('Saved learner note');
    expect(screen.getByText('Progress saved in this browser only')).toBeInTheDocument();
  });

  it('keeps a saved report opted in when removal fails and lets the learner retry', async () => {
    const user = userEvent.setup();
    startWithReport(true);
    const { unmount } = render(view());
    const checkbox = screen.getByRole('checkbox', { name: 'Keep report text on this device' });
    const findings = screen.getByLabelText('Findings and rationale');
    await user.type(findings, 'Saved learner note');
    const key = storageKey(case001);
    const saved = window.localStorage.getItem(key);

    vi.spyOn(Storage.prototype, 'setItem').mockImplementationOnce(() => {
      throw new Error('Storage access denied');
    });
    await user.click(checkbox);

    expect(checkbox).toBeChecked();
    expect(findings).toHaveValue('Saved learner note');
    expect(window.localStorage.getItem(key)).toBe(saved);
    expect(screen.getByText(/Could not remove saved report text/)).toHaveAttribute(
      'aria-live',
      'polite',
    );

    await user.click(checkbox);

    expect(checkbox).not.toBeChecked();
    expect(findings).toHaveValue('Saved learner note');
    expect(window.localStorage.getItem(key)).not.toContain('Saved learner note');
    unmount();
    render(view());
    expect(screen.getByLabelText('Findings and rationale')).toHaveValue('');
  });

  it('keeps report saving off after a failed opt-in and preserves the session draft', async () => {
    const user = userEvent.setup();
    startWithReport(false);
    render(view());
    const checkbox = screen.getByRole('checkbox', { name: 'Keep report text on this device' });
    const findings = screen.getByLabelText('Findings and rationale');
    await user.type(findings, 'Session learner note');

    const storageWrite = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('Storage access denied');
    });
    await user.click(checkbox);

    expect(checkbox).not.toBeChecked();
    expect(screen.getByText(/Could not save report text on this device/)).toBeVisible();
    await user.type(findings, ' edited');
    expect(findings).toHaveValue('Session learner note edited');

    storageWrite.mockRestore();
    await user.click(checkbox);
    expect(checkbox).toBeChecked();
    expect(window.localStorage.getItem(storageKey(case001))).toContain(
      'Session learner note edited',
    );
  });

  it('starts the report empty and flags overclaims and unknown evidence IDs', async () => {
    const user = userEvent.setup();
    render(view());

    await user.click(screen.getByRole('button', { name: /Begin evidence review/ }));
    await user.click(screen.getByRole('button', { name: /Continue to claim audit/ }));
    await submitExpectedDecisions(user);
    await user.click(screen.getByRole('button', { name: /Check my analysis/ }));
    await user.click(screen.getByRole('button', { name: /Build your analyst report/ }));

    expect(screen.getByLabelText('Assessment')).toHaveValue('');
    expect(screen.getByLabelText('Recommended next steps')).toHaveValue('');
    expect(screen.getByLabelText('Limitations and evidence gaps')).toHaveValue('');

    await user.type(
      screen.getByLabelText('Findings and rationale'),
      'EVT-9999 shows 423 records were exfiltrated.',
    );

    const checks = screen.getByRole('region', { name: 'Report checks' });
    expect(checks).toHaveTextContent('EVT-9999 is not in this evidence pack.');
    expect(checks).toHaveTextContent(/not a completed transfer/);
  });

  it('restores progress from an exported file and rejects foreign files', async () => {
    const user = userEvent.setup();
    window.localStorage.clear();
    render(view());
    const input = screen.getByLabelText('Import progress');

    await user.upload(
      input,
      new File(['{"format":"nope"}'], 'x.json', { type: 'application/json' }),
    );
    expect(
      await screen.findByText('That file is not a CaseForge progress file.'),
    ).toBeInTheDocument();

    const saved = exportAttempt(case001, { ...newAttempt(case001), step: 'evidence' });
    await user.upload(input, new File([saved], 'p.json', { type: 'application/json' }));
    expect(await screen.findByText('Progress restored from file.')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Explore the evidence pack.' })).toBeInTheDocument();
    window.localStorage.clear();
  });

  it('strips bidi and zero-width control characters from exported text', async () => {
    const user = userEvent.setup();
    window.localStorage.clear();
    render(view());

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

    const preview = screen.getByRole('region', { name: 'Report preview' }).textContent;
    expect(preview).toContain('safetext https://example.test/a');
    expect(preview).not.toMatch(/[\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/);
  });
});
