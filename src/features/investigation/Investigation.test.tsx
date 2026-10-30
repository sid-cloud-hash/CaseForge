import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import Investigation from './Investigation';

describe('CaseForge investigation workflow', () => {
  it('searches evidence and displays the selected record limitations', async () => {
    const user = userEvent.setup();
    render(<Investigation />);

    expect(screen.getByRole('heading', { name: 'Inspect the source records.' })).toBeInTheDocument();
    expect(screen.getByText('EVT-1050')).toBeInTheDocument();

    await user.type(screen.getByRole('searchbox', { name: 'Search evidence' }), 'JOB-7712');

    expect(screen.getAllByRole('button', { name: /EVT-1050/ })).toHaveLength(1);
    expect(screen.getAllByRole('button', { name: /EVT-1051/ })).toHaveLength(1);

    await user.click(screen.getByRole('button', { name: /EVT-1051/ }));
    expect(screen.getByText(/does not establish the job’s eventual outcome/i)).toBeInTheDocument();
  });

  it('requires all claim decisions before grading and explains the answer key', async () => {
    const user = userEvent.setup();
    render(<Investigation />);

    await user.click(screen.getByRole('button', { name: 'Claim audit' }));
    await user.click(screen.getByRole('button', { name: 'Check my analysis' }));

    expect(screen.getByRole('alert')).toHaveTextContent('Review all 5 claims');

    const expected = [
      ['CLM-01', 'Supported'],
      ['CLM-02', 'Contradicted'],
      ['CLM-03', 'Not established'],
      ['CLM-04', 'Not established'],
      ['CLM-05', 'Not established'],
    ];

    for (const [claimId, label] of expected) {
      const group = screen.getByRole('group', { name: new RegExp(claimId) });
      await user.click(within(group).getByRole('radio', { name: label }));
    }

    await user.click(screen.getByRole('button', { name: 'Check my analysis' }));

    expect(screen.getByRole('status')).toHaveTextContent('100');
    expect(screen.getAllByText(/successfully forwarded matching finance-operations messages/i).length).toBeGreaterThan(0);
    expect(screen.getByText(/no message trace or recipient-delivery confirmation/i)).toBeInTheDocument();
  });

  it('keeps learner report text in a text-only preview', async () => {
    const user = userEvent.setup();
    render(<Investigation />);

    await user.click(screen.getByRole('button', { name: 'Report builder' }));
    const findings = screen.getByRole('textbox', { name: 'Findings and rationale' });
    await user.type(findings, 'Observed: < 2 accounts matched; review & correlate before concluding.');

    const preview = screen.getByLabelText('Report preview');
    expect(preview).toHaveTextContent('Observed: < 2 accounts matched; review & correlate before concluding.');
    expect(preview.querySelector('strong')).toBeNull();
    expect(screen.getByText(/not uploaded or saved to a CaseForge account/i)).toBeInTheDocument();
  });
});
