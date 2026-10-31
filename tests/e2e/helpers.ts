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
