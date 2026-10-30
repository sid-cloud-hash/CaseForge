import { expect, test } from '@playwright/test';

test('shows the CaseForge investigation workspace at desktop and mobile widths', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/');

  await expect(page).toHaveTitle(/CaseForge/);
  await expect(
    page.getByRole('heading', { level: 1, name: 'Suspicious sign-in, confident AI' }),
  ).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Case workspace' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Inspect the source records.' })).toBeVisible();
  await expect(page.getByText('EVT-1050')).toBeVisible();

  await page.setViewportSize({ width: 375, height: 812 });
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Case workspace' })).toBeVisible();
  await expect(page.locator('body')).toHaveJSProperty('scrollWidth', 375);
});
