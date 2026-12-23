import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';

test('keeps library navigation and private report recovery consistent in CF-004', async ({
  page,
}) => {
  const note = 'Synthetic CF-004 report: the timed-out check leaves reputation unknown.';
  await page.goto('/');
  await page.getByRole('button', { name: 'Browse all cases' }).click();
  const librarySearch = page.getByRole('searchbox', { name: 'Search cases' });
  const domain = page.getByRole('combobox', { name: 'Filter by domain' });
  const progress = page.getByRole('combobox', { name: 'Filter by progress' });
  const caseButton = page.getByRole('button', { name: /case CF-004/ });
  const back = page.getByRole('button', { name: /Back to case library/ });
  await librarySearch.fill('CF-004');
  await domain.selectOption('Cloud and AI agent audit');
  await progress.selectOption('not-started');
  await caseButton.click();
  await page.getByRole('button', { name: /Begin evidence review/ }).click();
  const search = page.getByRole('searchbox', { name: 'Search evidence records' });
  const source = page.getByRole('combobox', { name: 'Filter by source system' });
  const sort = page.getByRole('combobox', { name: 'Sort by time' });
  await search.fill('EVT-4001');
  await source.selectOption('Fictional identity inventory');
  await sort.selectOption('newest');
  await page.getByRole('button', { name: /Continue to claim audit/ }).click();
  await expect(search).toHaveValue('EVT-4001');
  await expect(source).toHaveValue('Fictional identity inventory');
  await expect(sort).toHaveValue('newest');

  const decisions = [
    'Supported',
    'Not established',
    'Contradicted',
    'Contradicted',
    'Not established',
  ];
  for (const [index, label] of decisions.entries()) {
    await page
      .getByRole('group', { name: `Evidence classification for CLM-0${index + 1}` })
      .getByRole('button', { name: new RegExp(`^${label}`) })
      .click();
  }
  await page.getByRole('button', { name: /Check my analysis/ }).click();
  await page.getByRole('button', { name: /Build your analyst report/ }).click();
  const findings = page.getByLabel('Findings and rationale');
  await findings.fill(note);
  const pending = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export progress' }).click();
  const file = await (await pending).path();
  expect(await readFile(file, 'utf8')).toContain(note);

  await back.press('Enter');
  await expect(page.getByRole('heading', { level: 1, name: 'Case library' })).toBeFocused();
  await expect(librarySearch).toHaveValue('CF-004');
  await expect(domain).toHaveValue('Cloud and AI agent audit');
  await expect(progress).toHaveValue('not-started');
  await expect(page.getByText('0 / 4 cases', { exact: true })).toBeVisible();
  await progress.selectOption('all');
  await caseButton.click();
  await expect(findings).toHaveValue('');
  await page.getByRole('button', { name: /✓ Evidence/ }).click();
  await expect(search).toHaveValue('');
  await expect(source).toHaveValue('all');
  await expect(sort).toHaveValue('oldest');

  await page.getByLabel('Import progress').setInputFiles(file);
  await expect(findings).toHaveValue(note);
  await expect(page.getByText(/browser storage has not changed/)).toBeVisible();
  await expect(
    page.getByRole('checkbox', { name: 'Keep report text on this device' }),
  ).not.toBeChecked();
  const reportPending = page.waitForEvent('download');
  await page.getByRole('button', { name: /Download Markdown/ }).click();
  const report = await reportPending;
  expect(await readFile(await report.path(), 'utf8')).toContain(note);
  await back.click();
  await caseButton.click();
  await page
    .getByRole('button', { name: /Report/ })
    .first()
    .click();
  await expect(findings).toHaveValue('');
});
