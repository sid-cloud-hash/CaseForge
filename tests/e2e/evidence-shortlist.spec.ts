import { expect, test } from '@playwright/test';

test('keeps the agent case’s evidence shortlist while auditing claims', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Browse all cases' }).click();
  await page.getByRole('button', { name: /CF-004/ }).click();
  await page.getByRole('button', { name: /Begin evidence review/ }).click();

  const search = page.getByRole('searchbox', { name: 'Search evidence records' });
  const source = page.getByRole('combobox', { name: 'Filter by source system' });
  const sort = page.getByRole('combobox', { name: 'Sort by time' });
  await search.fill('EVT-4001');
  await source.selectOption('Fictional identity inventory');
  await sort.selectOption('newest');
  await page.getByRole('button', { name: /Continue to claim audit/ }).click();

  const reference = page.getByRole('complementary', { name: 'Evidence reference' });
  await expect(reference.getByRole('button', { name: /EVT-4001/ })).toBeVisible();
  await expect(reference.getByRole('button', { name: /EVT-4002/ })).toHaveCount(0);
  await expect(search).toHaveValue('EVT-4001');
  await expect(source).toHaveValue('Fictional identity inventory');
  await expect(sort).toHaveValue('newest');

  await page.getByRole('button', { name: /✓ Evidence/ }).click();
  await expect(search).toHaveValue('EVT-4001');
  await page.getByRole('button', { name: /Back to case library/ }).click();
  await page.getByRole('button', { name: /CF-004/ }).click();
  await expect(search).toHaveValue('');
  await expect(source).toHaveValue('all');
  await expect(sort).toHaveValue('oldest');
});
