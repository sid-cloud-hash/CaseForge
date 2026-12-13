import { expect, type Page } from '@playwright/test';

export const expectedDecisions = [
  ['CLM-01', 'Supported'],
  ['CLM-02', 'Contradicted'],
  ['CLM-03', 'Not established'],
  ['CLM-04', 'Not established'],
  ['CLM-05', 'Not established'],
];

export async function beginCase(page: Page) {
  await page.goto('/');
  await page.getByRole('button', { name: /Start the free case/ }).click();
}

export async function openEvidence(page: Page) {
  await beginCase(page);
  await page.getByRole('button', { name: /Begin evidence review/ }).click();
}

export async function openClaimAudit(page: Page) {
  await openEvidence(page);
  await page.getByRole('button', { name: /Continue to claim audit/ }).click();
}

export async function submitExpectedDecisions(page: Page) {
  for (const [claimId, label] of expectedDecisions) {
    const group = page.getByRole('group', { name: `Evidence classification for ${claimId}` });
    await group.getByRole('button', { name: new RegExp(`^${label}`) }).click();
  }
}

export const expectedCitations: Record<string, string[]> = {
  'CLM-01': ['EVT-1041'],
  'CLM-02': ['EVT-1045'],
  'CLM-03': ['EVT-1047', 'EVT-1048'],
  'CLM-04': ['EVT-1041', 'EVT-1044'],
  'CLM-05': ['EVT-1049', 'EVT-1050', 'EVT-1051'],
};

export async function citeExpectedEvidence(page: Page) {
  for (const [claimId, evidenceIds] of Object.entries(expectedCitations)) {
    const picker = page.locator('details.citation-picker', {
      has: page.getByText(`Cite evidence for ${claimId}`),
    });
    await picker.locator('summary').click();
    for (const evidenceId of evidenceIds) {
      await picker.getByRole('checkbox', { name: new RegExp(evidenceId) }).check();
    }
  }
}

export async function openFeedback(page: Page) {
  await openClaimAudit(page);
  await submitExpectedDecisions(page);
  await page.getByRole('button', { name: /Check my analysis/ }).click();
  await expect(
    page.getByRole('heading', { name: 'Review the reasoning, not just the score.' }),
  ).toBeVisible();
}

export async function openReportEditor(page: Page) {
  await openFeedback(page);
  await page.getByRole('button', { name: /Build your analyst report/ }).click();
  await expect(page.getByLabel('Findings and rationale')).toBeVisible();
}
