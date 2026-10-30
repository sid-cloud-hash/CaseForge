import { expect, test } from '@playwright/test';

test('completes the Case 001 evidence-to-report journey on desktop', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto('/');

  await expect(page).toHaveTitle(/CaseForge/);
  await expect(
    page.getByRole('heading', { level: 1, name: /Don't accept the summary/ }),
  ).toBeVisible();
  await page.getByRole('button', { name: /Start the free case/ }).click();

  await expect(
    page.getByRole('heading', { name: 'Suspicious sign-in, confident AI' }),
  ).toBeVisible();
  await page.getByRole('button', { name: /Begin evidence review/ }).click();

  const search = page.getByRole('searchbox', { name: 'Search evidence records' });
  await search.fill('JOB-7712');
  await expect(page.getByRole('button', { name: /EVT-1050/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /EVT-1051/ })).toBeVisible();
  await page.getByRole('button', { name: /EVT-1051/ }).click();
  await expect(
    page.getByText(/eventual outcome after the supplied observation window/i),
  ).toBeVisible();

  await page.getByRole('button', { name: /Continue to claim audit/ }).click();

  const decisions = [
    ['CLM-01', 'Supported'],
    ['CLM-02', 'Contradicted'],
    ['CLM-03', 'Not established'],
    ['CLM-04', 'Not established'],
    ['CLM-05', 'Not established'],
  ];

  for (const [claimId, label] of decisions) {
    const group = page.getByRole('group', { name: `Evidence classification for ${claimId}` });
    await group.getByRole('button', { name: new RegExp(`^${label}`) }).click();
  }

  await page.getByRole('button', { name: /Check my analysis/ }).click();
  await expect(
    page.getByRole('heading', { name: 'Review the reasoning, not just the score.' }),
  ).toBeVisible();
  await expect(page.locator('.score-ring strong')).toHaveText('100');

  await page.getByRole('button', { name: /Build your analyst report/ }).click();
  await page
    .getByLabel('Findings and rationale')
    .fill(
      'The supplied records show an export job was still running at the last observation. Completion and egress are not established.',
    );

  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: /Download Markdown/ }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe('cf-001-analyst-report.md');
});

test('keeps the CaseForge overview usable at mobile width', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto('/');

  await expect(
    page.getByRole('heading', { level: 1, name: /Don't accept the summary/ }),
  ).toBeVisible();
  await page.getByRole('button', { name: /Start the free case/ }).click();
  await expect(
    page.getByRole('heading', { name: 'Suspicious sign-in, confident AI' }),
  ).toBeVisible();
  await expect(page.locator('body')).toHaveJSProperty('scrollWidth', 375);
});
