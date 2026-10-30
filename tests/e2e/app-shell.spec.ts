import { expect, test } from '@playwright/test';

test('shows the accessible foundation overview at desktop and mobile widths', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/');

  await expect(page).toHaveTitle(/CaseForge/);
  await expect(
    page.getByRole('heading', { level: 1, name: 'Make every conclusion traceable.' }),
  ).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Primary' })).toBeVisible();
  await expect(page.getByText('No practice case is available yet.')).toBeVisible();

  await page.getByRole('link', { name: 'Roadmap' }).click();
  await expect(page).toHaveURL(/#roadmap$/);
  await expect(page.getByRole('heading', { name: 'Building the foundation' })).toBeVisible();

  await page.setViewportSize({ width: 375, height: 812 });
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Primary' })).toBeVisible();
  await expect(page.locator('body')).toHaveJSProperty('scrollWidth', 375);
});
