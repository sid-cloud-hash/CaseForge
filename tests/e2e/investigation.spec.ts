import { expect, test } from '@playwright/test';

test('completes the synthetic case and exports a report', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/');

  await expect(page).toHaveTitle(/CaseForge/);
  await expect(page.getByRole('heading', { name: 'Suspicious sign-in, confident AI' })).toBeVisible();

  await page.getByRole('button', { name: 'Claim audit' }).click();
  const answers = [
    ['CLM-01', 'Supported'],
    ['CLM-02', 'Contradicted'],
    ['CLM-03', 'Not established'],
    ['CLM-04', 'Not established'],
    ['CLM-05', 'Not established'],
  ];

  for (const [claimId, label] of answers) {
    await page.getByRole('group', { name: new RegExp(claimId) }).getByRole('radio', { name: label }).check();
  }

  await page.getByRole('button', { name: 'Check my analysis' }).click();
  await expect(page.getByRole('status')).toContainText('100');

  await page.getByRole('button', { name: 'Report builder' }).click();
  await page.getByLabel('Findings and rationale').fill(
    'The supplied logs establish the session and mailbox rule configuration; they do not prove message delivery or exfiltration.',
  );
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download Markdown report' }).click();
  const file = await download;
  expect(file.suggestedFilename()).toContain('suspicious-sign-in');
  expect(file.suggestedFilename()).toMatch(/\.md$/);

  await page.setViewportSize({ width: 375, height: 812 });
  await expect(page.getByRole('heading', { name: 'Suspicious sign-in, confident AI' })).toBeVisible();
  await expect(page.locator('body')).toHaveJSProperty('scrollWidth', 375);
});
