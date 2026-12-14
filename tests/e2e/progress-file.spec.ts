import { expect, test } from '@playwright/test';
import { openClaimAudit, submitExpectedDecisions } from './helpers';

test('restores a downloaded report draft without saving its text in the browser', async ({
  page,
}) => {
  const note = 'Synthetic learner draft restored only from the progress file.';
  await openClaimAudit(page);
  await submitExpectedDecisions(page);
  await page.getByRole('button', { name: /Check my analysis/ }).click();
  await page.getByRole('button', { name: /Build your analyst report/ }).click();
  const findings = page.getByLabel('Findings and rationale');
  await findings.fill(note);

  const pending = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export progress' }).click();
  const file = await (await pending).path();
  expect(file).toBeTruthy();
  await expect(page.getByText(/includes any report text/)).toBeVisible();

  await page.reload();
  await page.getByRole('button', { name: /Start the free case/ }).click();
  await expect(findings).toHaveValue('');
  await page.getByLabel('Import progress').setInputFiles(file);
  await expect(findings).toHaveValue(note);
  await expect(page.getByText(/browser storage has not changed/)).toBeVisible();
  await expect(
    page.getByRole('checkbox', { name: 'Keep report text on this device' }),
  ).not.toBeChecked();

  await findings.fill(note + ' Still private.');
  await expect(page.getByText('Progress saved in this browser only')).toBeVisible();
  await page.reload();
  await page.getByRole('button', { name: /Start the free case/ }).click();
  await expect(findings).toHaveValue('');
});
