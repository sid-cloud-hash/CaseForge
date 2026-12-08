import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import {
  chooseDecisions,
  openClaimAudit,
  openEvidence,
  openEvidenceDrawer,
  submitExpectedDecisions,
} from './helpers';

test('opens a per-claim evidence drawer as a side panel and returns focus on close', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await openClaimAudit(page);
  const { trigger, drawer } = await openEvidenceDrawer(page, 'CLM-01');

  // Modal: focus starts inside, and the page behind is inert.
  await expect(drawer.getByRole('button', { name: 'Close' })).toBeFocused();
  const box = await drawer.boundingBox();
  expect(box?.width).toBeLessThan(1280);
  expect(Math.round((box?.x ?? 0) + (box?.width ?? 0))).toBe(1280);
  await expect(drawer.getByRole('searchbox', { name: 'Search evidence records' })).toBeVisible();
  // A native modal makes the page inert: Tab cycles through the drawer and, past its last
  // control, the browser's own UI (document.body here) — never the page behind.
  const outside: string[] = [];
  let returnedToDrawer = false;
  for (let presses = 0; presses < 60; presses += 1) {
    await page.keyboard.press('Tab');
    const [inDrawer, isBody, label] = await drawer.evaluate((element) => [
      element.contains(document.activeElement),
      document.activeElement === document.body,
      document.activeElement?.outerHTML.slice(0, 80) ?? '',
    ]);
    if (!inDrawer && !isBody) {
      outside.push(String(label));
    }
    returnedToDrawer ||= Boolean(inDrawer) && presses > 30;
  }
  expect(outside).toEqual([]);
  expect(returnedToDrawer).toBe(true);

  await drawer.getByRole('searchbox', { name: 'Search evidence records' }).fill('MFA');
  await drawer.getByRole('checkbox', { name: 'Cite for CLM-01: EVT-1045' }).check();
  await page.keyboard.press('Escape');
  await expect(drawer).toBeHidden();
  await expect(trigger).toBeFocused();
  await expect(page.getByText('Your evidence: EVT-1045')).toBeVisible();

  await trigger.click();
  await expect(drawer.getByRole('checkbox', { name: 'Cite for CLM-01: EVT-1045' })).toBeChecked();
  await drawer.getByRole('button', { name: 'Close' }).click();
  await expect(trigger).toBeFocused();
});

test('shows the evidence drawer as a full-screen sheet on narrow screens', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await openClaimAudit(page);
  const { drawer } = await openEvidenceDrawer(page, 'CLM-03');
  const box = await drawer.boundingBox();
  expect(box).toMatchObject({ x: 0, y: 0, width: 375, height: 812 });
  const scrollWidth = await drawer.evaluate((element) => element.scrollWidth);
  expect(scrollWidth).toBeLessThanOrEqual(375);
});

test('gives unscored citation feedback and exports learner evidence separately', async ({
  page,
}) => {
  await openClaimAudit(page);
  const { drawer } = await openEvidenceDrawer(page, 'CLM-01');
  await drawer.getByRole('checkbox', { name: 'Cite for CLM-01: EVT-1041' }).check();
  await drawer.getByRole('checkbox', { name: 'Cite for CLM-01: EVT-1045' }).check();
  await drawer.getByRole('button', { name: 'Close' }).click();
  await submitExpectedDecisions(page);
  await page.getByRole('button', { name: /Check my analysis/ }).click();

  await expect(page.locator('.score-ring strong')).toHaveText('100');
  const card = page.locator('.feedback-card', { hasText: 'CLM-01' });
  await expect(card).toContainText('You cited: EVT-1041, EVT-1045');
  await expect(card).toContainText('The answer key uses');
  await expect(card).toContainText('You also cited: EVT-1045.');
  await expect(card).not.toContainText(/wrong|incorrect/i);
  await expect(page.locator('.feedback-card', { hasText: 'CLM-02' })).toContainText(
    'You cited: None cited',
  );

  await page.getByRole('button', { name: /Build your analyst report/ }).click();
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: /Download Markdown/ }).click();
  const path = await (await downloadPromise).path();
  const markdown = await readFile(path!, 'utf8');
  expect(markdown).toContain(
    [
      '- Your decision: Supported · Matched the answer key',
      '  - Your evidence: EVT-1041, EVT-1045',
      '- Answer key (exercise): expected Supported',
      '  - Answer-key evidence: EVT-1041',
    ].join('\n'),
  );
  expect(markdown).toContain('  - Your evidence: None cited\n- Answer key (exercise)');
});

test('asks before discarding citations even without decisions', async ({ page }) => {
  await openClaimAudit(page);
  const { drawer } = await openEvidenceDrawer(page, 'CLM-02');
  await drawer.getByRole('checkbox', { name: 'Cite for CLM-02: EVT-1047' }).check();
  await page.keyboard.press('Escape');

  const dialogs: string[] = [];
  page.once('dialog', async (dialog) => {
    dialogs.push(dialog.message());
    await dialog.dismiss();
  });
  await page.getByRole('button', { name: /Back to CaseForge/ }).click();
  expect(dialogs).toHaveLength(1);
  expect(dialogs[0]).toContain('evidence citations');
  await expect(page.getByText('Your evidence: EVT-1047')).toBeVisible();
});

test('records an optional initial read before the triage summary and reports AI agreement', async ({
  page,
}) => {
  await openEvidence(page);
  await expect(page.getByText('Automated triage draft')).toHaveCount(0);
  await page
    .getByLabel('Your initial read (before you see the AI summary)')
    .fill('Looks like a *password spray* followed by an approved MFA prompt.');
  await page.getByRole('button', { name: /Continue to claim audit/ }).click();
  await expect(page.getByText('Automated triage draft')).toBeVisible();

  // Learner accepts CLM-01 and CLM-04; the key accepts only CLM-01.
  await chooseDecisions(page, [
    ['CLM-01', 'Supported'],
    ['CLM-02', 'Contradicted'],
    ['CLM-03', 'Not established'],
    ['CLM-04', 'Supported'],
    ['CLM-05', 'Not established'],
  ]);
  await page.getByRole('button', { name: /Check my analysis/ }).click();
  await expect(page.locator('.score-ring strong')).toHaveText('80');
  await expect(page.locator('.ai-agreement')).toHaveText(
    'AI agreement: you accepted 2 of 5 simulated triage claims and overrode 3. The answer key accepts 1 and overrides 4. Informational only; not scored.',
  );

  await page.getByRole('button', { name: /Build your analyst report/ }).click();
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: /Download Markdown/ }).click();
  const markdown = await readFile((await (await downloadPromise).path())!, 'utf8');
  expect(markdown).toContain(
    '## Initial read (before AI summary)\nLooks like a \\*password spray\\* followed by an approved MFA prompt.\n\n## Assessment',
  );
});

test('moves between steps with browser Back and Forward and titles each step', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveTitle('CaseForge — Evidence-first investigation practice');
  await page.getByRole('button', { name: /Start the free case/ }).click();
  await expect(page).toHaveURL(/#\/cases\/CF-001\/brief$/);
  await expect(page).toHaveTitle('Brief — CF-001 — CaseForge');
  await page.getByRole('button', { name: /Begin evidence review/ }).click();
  await expect(page).toHaveTitle('Evidence — CF-001 — CaseForge');
  await page.getByRole('button', { name: /Continue to claim audit/ }).click();
  await expect(page).toHaveTitle('Claim audit — CF-001 — CaseForge');
  await submitExpectedDecisions(page);
  await page.getByRole('button', { name: /Check my analysis/ }).click();
  await expect(page).toHaveURL(/#\/cases\/CF-001\/results$/);
  await expect(page).toHaveTitle('Feedback — CF-001 — CaseForge');
  await page.getByRole('button', { name: /Build your analyst report/ }).click();
  await expect(page).toHaveTitle('Report — CF-001 — CaseForge');

  const feedbackHeading = page.getByRole('heading', {
    name: 'Review the reasoning, not just the score.',
  });
  await page.goBack();
  await expect(feedbackHeading).toBeFocused();
  await expect(page).toHaveTitle('Feedback — CF-001 — CaseForge');
  await page.goBack();
  await expect(
    page.getByRole('heading', { name: 'Which statements survive scrutiny?' }),
  ).toBeFocused();
  await expect(page.getByText('5 / 5 decisions')).toBeVisible();
  await page.goForward();
  await expect(feedbackHeading).toBeFocused();
  await expect(page).toHaveURL(/#\/cases\/CF-001\/results$/);
  // Only step ids are in the URL.
  expect(new URL(page.url()).hash).toBe('#/cases/CF-001/results');
});

test('falls back from deep links to steps that are not available', async ({ page }) => {
  // A reload or fresh visit has no state, so later steps fall back to the brief.
  await page.goto('/#/cases/CF-001/report');
  await expect(page.getByRole('heading', { name: 'Start with what is known.' })).toBeVisible();
  await expect(page).toHaveURL(/#\/cases\/CF-001\/brief$/);
  await expect(page).toHaveTitle('Brief — CF-001 — CaseForge');

  await page.getByRole('button', { name: /Begin evidence review/ }).click();
  await page.getByRole('button', { name: /Continue to claim audit/ }).click();
  await chooseDecisions(page, [['CLM-01', 'Supported']]);
  await page.evaluate(() => {
    window.location.hash = '#/cases/CF-001/results';
  });
  await expect(page).toHaveURL(/#\/cases\/CF-001\/claims$/);
  await expect(page.getByText('1 / 5 decisions')).toBeVisible();

  await page.reload();
  await expect(page.getByRole('heading', { name: 'Start with what is known.' })).toBeVisible();
  await expect(page).toHaveURL(/#\/cases\/CF-001\/brief$/);
});

test('asks before Back leaves a case with work', async ({ page }) => {
  const dialogs: string[] = [];
  let answer = false;
  page.on('dialog', async (dialog) => {
    dialogs.push(dialog.type());
    await (answer ? dialog.accept() : dialog.dismiss());
  });
  await openClaimAudit(page);
  await chooseDecisions(page, [['CLM-01', 'Supported']]);
  await page.goBack();
  await page.goBack();
  await expect(page.getByRole('heading', { name: 'Start with what is known.' })).toBeVisible();
  expect(dialogs).toEqual([]);

  await page.goBack();
  await expect.poll(() => dialogs).toEqual(['confirm']);
  await expect(page.getByRole('heading', { name: 'Start with what is known.' })).toBeVisible();
  await expect(page).toHaveURL(/#\/cases\/CF-001\/brief$/);
  await page
    .getByRole('navigation', { name: 'Investigation steps' })
    .getByRole('button', { name: /Claim audit/ })
    .click();
  await expect(page.getByText('1 / 5 decisions')).toBeVisible();

  answer = true;
  await page
    .getByRole('navigation', { name: 'Primary' })
    .getByRole('button', { name: 'Overview' })
    .click();
  await expect(
    page.getByRole('heading', { level: 1, name: /Don't accept the summary/ }),
  ).toBeVisible();
  await expect(page).toHaveURL(/#\/$/);
  await expect(page).toHaveTitle('CaseForge — Evidence-first investigation practice');
  // One confirm for the button; the hash change it causes must not ask again.
  await page.waitForTimeout(100);
  expect(dialogs).toEqual(['confirm', 'confirm']);
});
