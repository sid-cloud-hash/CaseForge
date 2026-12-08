import AxeBuilder from '@axe-core/playwright';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { beginCase, openClaimAudit, openEvidence, openFeedback, openReportEditor } from './helpers';

const qualityOutputDirectory = process.env.CASEFORGE_QUALITY_OUTPUT_DIRECTORY;

async function recordAccessibilityScan(page: Page, state: string) {
  const result = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  const scan = {
    state,
    scannedAt: new Date().toISOString(),
    violations: result.violations.map((violation) => ({
      id: violation.id,
      impact: violation.impact ?? 'unknown',
      help: violation.help,
      description: violation.description,
      helpUrl: violation.helpUrl,
      nodes: violation.nodes.map((node) => ({
        target: node.target,
        summary: node.failureSummary,
      })),
    })),
  };

  if (qualityOutputDirectory) {
    await mkdir(qualityOutputDirectory, { recursive: true });
    const filename = `accessibility-${state.toLowerCase().replaceAll(/[^a-z0-9]+/g, '-')}.json`;
    await writeFile(join(qualityOutputDirectory, filename), `${JSON.stringify(scan, null, 2)}\n`);
  }

  const severeViolations = scan.violations.filter((violation) =>
    ['critical', 'serious'].includes(violation.impact),
  );
  expect(
    severeViolations,
    `${state} has critical or serious axe violations: ${JSON.stringify(severeViolations, null, 2)}`,
  ).toEqual([]);
}

test('has no critical or serious axe violations on the application overview', async ({ page }) => {
  await page.goto('/');
  await recordAccessibilityScan(page, 'overview');
});

test('has no critical or serious axe violations on the case briefing', async ({ page }) => {
  await beginCase(page);
  await recordAccessibilityScan(page, 'case briefing');
});

test('has no critical or serious axe violations in the evidence explorer', async ({ page }) => {
  await openEvidence(page);
  await recordAccessibilityScan(page, 'evidence explorer');
});

test('has no critical or serious axe violations in the claim audit', async ({ page }) => {
  await openClaimAudit(page);
  await recordAccessibilityScan(page, 'claim audit');
});

test('has no critical or serious axe violations in feedback', async ({ page }) => {
  await openFeedback(page);
  await recordAccessibilityScan(page, 'feedback');
});

test('has no critical or serious axe violations in the report editor', async ({ page }) => {
  await openReportEditor(page);
  await recordAccessibilityScan(page, 'report editor');
});

test('has no critical or serious axe violations in the report preview', async ({ page }) => {
  await openReportEditor(page);
  await page
    .getByLabel('Findings and rationale')
    .fill('Synthetic practice note for accessibility review.');
  await expect(page.getByRole('region', { name: 'Report preview' })).toContainText(
    'Synthetic practice note for accessibility review.',
  );
  await recordAccessibilityScan(page, 'report preview');
});

test('keeps keyboard entry accessible on the application overview', async ({ page }) => {
  await page.goto('/');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Skip to content' })).toBeFocused();
  await recordAccessibilityScan(page, 'keyboard interactions');
});

test('has no critical or serious axe violations in the case library', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /Browse all cases/ }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Case library' })).toBeVisible();
  await recordAccessibilityScan(page, 'case library');
});

test('has no critical or serious axe violations in the agent trace claim audit', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByRole('button', { name: /Browse all cases/ }).click();
  await page.getByRole('button', { name: /CF-004/ }).click();
  await page.getByRole('button', { name: /Begin evidence review/ }).click();
  await page.getByRole('button', { name: /Continue to claim audit/ }).click();
  await page.locator('details.citation-picker summary').first().click();
  await recordAccessibilityScan(page, 'agent trace claim audit');
});
