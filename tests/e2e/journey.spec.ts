import { readFile } from 'node:fs/promises';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { openClaimAudit } from './helpers';

// Two exact-label misses (CLM-01, CLM-04) out of five claims: 60/100.
const wrongDecisions = [
  ['CLM-01', 'Contradicted'],
  ['CLM-02', 'Contradicted'],
  ['CLM-03', 'Not established'],
  ['CLM-04', 'Supported'],
  ['CLM-05', 'Not established'],
];

async function chooseDecisions(page: Page, decisions: string[][]) {
  for (const [claimId, label] of decisions) {
    const group = page.getByRole('group', { name: `Evidence classification for ${claimId}` });
    await group.getByRole('button', { name: new RegExp(`^${label}`) }).click();
  }
}

async function downloadReport(page: Page): Promise<string> {
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: /Download Markdown/ }).click();
  const path = await (await downloadPromise).path();
  if (!path) {
    throw new Error('Expected the report download to be available');
  }
  return readFile(path, 'utf8');
}

function claimBlock(markdown: string, claimId: string): string {
  const start = markdown.indexOf(`### ${claimId} `);
  expect(start, `${claimId} block should exist`).toBeGreaterThanOrEqual(0);
  const end = markdown.indexOf('\n#', start + 1);
  return markdown.slice(start, end);
}

async function expectStepStart(page: Page, heading: Locator) {
  await expect(heading).toBeFocused();
  await expect(heading).toBeInViewport();
  await expect(page.getByRole('navigation', { name: 'Investigation steps' })).toBeInViewport({
    ratio: 1,
  });
}

for (const viewport of [
  { width: 1280, height: 720 },
  { width: 375, height: 812, reducedMotion: 'reduce' as const },
]) {
  test(`focuses the step heading and shows the step top after each transition at ${viewport.width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await page.emulateMedia({ reducedMotion: viewport.reducedMotion ?? 'no-preference' });
    await page.goto('/');
    await page.getByRole('button', { name: /Start the free case/ }).click();
    const caseTitle = page.getByRole('heading', {
      level: 1,
      name: 'Suspicious sign-in, confident AI',
    });
    await expect(caseTitle).toBeFocused();
    await expect(caseTitle).toBeInViewport();

    await page.getByRole('button', { name: /Begin evidence review/ }).click();
    await expectStepStart(page, page.getByRole('heading', { name: 'Explore the evidence pack.' }));

    await page.getByRole('button', { name: /Continue to claim audit/ }).click();
    await expectStepStart(
      page,
      page.getByRole('heading', { name: 'Which statements survive scrutiny?' }),
    );

    await chooseDecisions(page, wrongDecisions);
    await page.getByRole('button', { name: /Check my analysis/ }).click();
    const feedbackHeading = page.getByRole('heading', {
      name: 'Review the reasoning, not just the score.',
    });
    await expectStepStart(page, feedbackHeading);

    await page.getByRole('button', { name: /Build your analyst report/ }).click();
    await expectStepStart(page, page.getByRole('heading', { name: 'Build your analyst report.' }));

    await page.getByRole('button', { name: /Back to feedback/ }).click();
    await expectStepStart(page, feedbackHeading);

    await page.getByRole('button', { name: /EVT-1045/ }).click();
    await expectStepStart(page, page.getByRole('heading', { name: 'Explore the evidence pack.' }));
  });
}

test('explains a partly wrong analysis and exports it without contradiction', async ({ page }) => {
  await openClaimAudit(page);
  await chooseDecisions(page, wrongDecisions);
  await page.getByRole('button', { name: /Check my analysis/ }).click();

  await expect(page.locator('.score-ring strong')).toHaveText('60');
  await expect(
    page.getByRole('heading', { name: 'Good start. Review the evidence gaps.' }),
  ).toBeVisible();
  await expect(page.getByText('You matched 3 of 5 expected classifications.')).toBeVisible();
  await expect(page.locator('.feedback-status', { hasText: 'Review' })).toHaveCount(2);
  await expect(page.locator('.feedback-status', { hasText: 'Matched' })).toHaveCount(3);
  const firstCard = page.locator('.feedback-card', { hasText: 'CLM-01' });
  await expect(firstCard.locator('.feedback-status')).toHaveText('Review');
  await expect(firstCard.locator('.feedback-decision')).toContainText(
    'Your label: Contradicted · Expected: Supported',
  );

  await page.getByRole('button', { name: /Build your analyst report/ }).click();
  for (const field of [
    'Report title',
    'Assessment',
    'Confidence statement',
    'Findings and rationale',
    'Recommended next steps',
    'Limitations and evidence gaps',
  ]) {
    await expect(page.getByLabel(field), `${field} should start empty`).toHaveValue('');
  }

  const emptyFindingsWarning = page.getByText(/Findings and rationale is empty/);
  const firstMarkdown = await downloadReport(page);
  await expect(emptyFindingsWarning).toBeVisible();
  expect(firstMarkdown).toContain('## Assessment\nNot provided.\n');
  expect(firstMarkdown).toContain('## Findings and rationale\nNot provided.\n');

  await page.getByLabel('Findings and rationale').fill('Learner findings for a partly wrong run.');
  const markdown = await downloadReport(page);
  await expect(emptyFindingsWarning).toHaveCount(0);

  expect(markdown).toContain('- Claim-label score: 60/100 (practice rubric only)');
  expect(markdown).not.toContain('Analyst decision');
  expect(claimBlock(markdown, 'CLM-01')).toContain(
    [
      '- Your decision: Contradicted · Differs from the answer key',
      '- Answer key (exercise): expected Supported',
      '  - Answer-key evidence: EVT-1041',
      '  - Answer-key rationale: EVT-1041 explicitly records',
    ].join('\n'),
  );
  expect(claimBlock(markdown, 'CLM-02')).toContain(
    '- Your decision: Contradicted · Matched the answer key\n- Answer key (exercise): expected Contradicted',
  );
  expect(claimBlock(markdown, 'CLM-04')).toContain(
    '- Your decision: Supported · Differs from the answer key\n- Answer key (exercise): expected Not established',
  );
});

test('exports Markdown that matches the preview and keeps the report structure', async ({
  page,
}) => {
  await openClaimAudit(page);
  await chooseDecisions(page, wrongDecisions);
  await page.getByRole('button', { name: /Check my analysis/ }).click();
  await page.getByRole('button', { name: /Build your analyst report/ }).click();
  await page.getByLabel('Report title').fill('Learner report title');
  await page
    .getByLabel('Findings and rationale')
    .fill('EVT-1045 shows MFA was satisfied. Transfer completion is not established.');
  await page.getByLabel('Recommended next steps').fill('Learner next steps.');
  await page.getByLabel('Limitations and evidence gaps').fill('Learner limitations.');

  const preview = page.getByRole('region', { name: 'Report preview' }).locator('pre');
  const markdown = await downloadReport(page);
  expect(markdown).toBe(await preview.textContent());

  const sections = [
    '# Learner report title',
    '- Case: CF-001 · Suspicious sign-in, confident AI · version 0.1.0',
    '- Scenario: Fictional, synthetic training data only',
    '## Assessment',
    '## Confidence',
    '## Findings and rationale',
    'EVT-1045 shows MFA was satisfied. Transfer completion is not established.',
    '## Claim review',
    '### CLM-01 — ',
    '### CLM-02 — ',
    '### CLM-03 — ',
    '### CLM-04 — ',
    '### CLM-05 — ',
    '## Recommended next steps',
    'Learner next steps.',
    '## Limitations and evidence gaps',
    'Learner limitations.',
    '## Training boundary',
    'This report is an educational artifact based on fictional synthetic evidence. It is not a real incident report, certification, or proof of professional competence.',
  ];
  let cursor = 0;
  for (const section of sections) {
    const index = markdown.indexOf(section, cursor);
    expect(index, `"${section}" should appear in order`).toBeGreaterThanOrEqual(0);
    cursor = index + section.length;
  }
  expect(markdown.startsWith('# Learner report title\n')).toBe(true);
});

test('asks before discarding work and warns before unload', async ({ page }) => {
  await openClaimAudit(page);
  await chooseDecisions(page, wrongDecisions.slice(0, 1));

  const dialogs: string[] = [];
  page.once('dialog', async (dialog) => {
    dialogs.push(dialog.type());
    await dialog.dismiss();
  });
  await page
    .getByRole('navigation', { name: 'Primary' })
    .getByRole('button', { name: 'Overview' })
    .click();
  await expect(page.getByText('1 / 5 decisions')).toBeVisible();

  page.once('dialog', async (dialog) => {
    dialogs.push(dialog.type());
    await dialog.accept();
  });
  await page.getByRole('button', { name: /Back to CaseForge/ }).click();
  await expect(
    page.getByRole('heading', { level: 1, name: /Don't accept the summary/ }),
  ).toBeVisible();
  expect(dialogs).toEqual(['confirm', 'confirm']);

  await openClaimAudit(page);
  await chooseDecisions(page, wrongDecisions);
  await page.getByRole('button', { name: /Check my analysis/ }).click();
  page.once('dialog', (dialog) => dialog.dismiss());
  await page.getByRole('button', { name: /Try the case again/ }).click();
  await expect(page.locator('.score-ring strong')).toHaveText('60');

  await page.getByRole('button', { name: /Build your analyst report/ }).click();
  page.once('dialog', (dialog) => dialog.accept());
  await page.getByRole('button', { name: /Reset this practice case/ }).click();
  await expect(page.getByRole('heading', { name: 'Start with what is known.' })).toBeVisible();

  await page.getByRole('button', { name: /Begin evidence review/ }).click();
  await page.getByRole('button', { name: /Continue to claim audit/ }).click();
  await expect(page.getByText('0 / 5 decisions')).toBeVisible();
  await chooseDecisions(page, wrongDecisions.slice(0, 1));
  const beforeUnload = page.waitForEvent('dialog');
  await page.close({ runBeforeUnload: true });
  const dialog = await beforeUnload;
  expect(dialog.type()).toBe('beforeunload');
  await dialog.accept();
});

test('gives report inputs a solid focus outline and small controls 24px targets', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await openClaimAudit(page);
  await chooseDecisions(page, wrongDecisions);
  await page.getByRole('button', { name: /Check my analysis/ }).click();

  const expectTarget = async (target: Locator) => {
    const box = await target.boundingBox();
    expect(box?.height, `${target} height`).toBeGreaterThanOrEqual(24);
  };
  await expectTarget(page.locator('.feedback-alternatives summary').first());

  await page.getByRole('button', { name: /Build your analyst report/ }).click();
  const primaryNav = page.getByRole('navigation', { name: 'Primary' });
  await expectTarget(primaryNav.getByRole('button', { name: 'Overview' }));
  await expectTarget(primaryNav.getByRole('link', { name: 'Method' }));
  await expectTarget(page.getByRole('button', { name: /Back to CaseForge/ }));
  await expectTarget(page.getByRole('button', { name: /Reset this practice case/ }));

  const title = page.getByLabel('Report title');
  await title.focus();
  const [outline, focusColor] = await title.evaluate((element) => {
    const sample = document.createElement('span');
    sample.style.color = 'var(--color-focus)';
    document.body.append(sample);
    const color = getComputedStyle(sample).color;
    sample.remove();
    const style = getComputedStyle(element);
    return [`${style.outlineStyle} ${style.outlineColor}`, color];
  });
  expect(outline).toBe(`solid ${focusColor}`);
});
