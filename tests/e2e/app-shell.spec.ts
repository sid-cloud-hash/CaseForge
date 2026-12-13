import { readFile } from 'node:fs/promises';
import { expect, test, type Locator, type Page } from '@playwright/test';
import {
  citeExpectedEvidence,
  expectedDecisions,
  openClaimAudit,
  submitExpectedDecisions,
} from './helpers';

declare global {
  interface Window {
    __caseForgeObjectUrlAudit?: { created: string[]; revoked: string[] };
  }
}

async function expectNoHorizontalOverflow(page: Page) {
  const [scrollWidth, viewportWidth] = await page.evaluate(() => [
    document.documentElement.scrollWidth,
    window.innerWidth,
  ]);
  expect(scrollWidth).toBeLessThanOrEqual(viewportWidth);
}

async function tabTo(page: Page, target: Locator) {
  for (let attempts = 0; attempts < 100; attempts += 1) {
    if (await target.evaluate((element) => element === document.activeElement)) {
      return;
    }
    await page.keyboard.press('Tab');
  }

  throw new Error('Could not reach the requested control using keyboard navigation');
}

function contrastRatio(foreground: string, background: string): number {
  function luminance(color: string): number {
    const channels = color.match(/[\d.]+/g);

    if (!channels || channels.length < 3) {
      throw new Error(`Expected an RGB color, received ${color}`);
    }

    const [red, green, blue] = channels.slice(0, 3).map(Number);
    const linearize = (channel: number) => {
      const normalized = channel / 255;
      return normalized <= 0.04045 ? normalized / 12.92 : ((normalized + 0.055) / 1.055) ** 2.4;
    };

    return (
      0.2126 * linearize(Number(red)) +
      0.7152 * linearize(Number(green)) +
      0.0722 * linearize(Number(blue))
    );
  }

  const foregroundLuminance = luminance(foreground);
  const backgroundLuminance = luminance(background);

  return (
    (Math.max(foregroundLuminance, backgroundLuminance) + 0.05) /
    (Math.min(foregroundLuminance, backgroundLuminance) + 0.05)
  );
}

async function expectAccentContrast(page: Page) {
  const pairs = await page.evaluate(() => {
    const primaryButton = document.querySelector<HTMLElement>('.button-primary');
    const brandBar = document.querySelector<HTMLElement>('.brand-mark span');

    if (!primaryButton || !brandBar?.parentElement) {
      throw new Error('Expected the overview to render accent controls');
    }

    const primaryStyle = getComputedStyle(primaryButton);
    const brandStyle = getComputedStyle(brandBar);

    return [
      {
        name: 'primary button',
        foreground: primaryStyle.color,
        background: primaryStyle.backgroundColor,
      },
      {
        name: 'brand mark',
        foreground: brandStyle.backgroundColor,
        background: getComputedStyle(brandBar.parentElement).backgroundColor,
      },
    ];
  });

  for (const pair of pairs) {
    expect(
      contrastRatio(pair.foreground, pair.background),
      `${pair.name} contrast should meet 4.5:1`,
    ).toBeGreaterThanOrEqual(4.5);
  }
}

async function expectMutedTextContrast(page: Page, colorScheme: string) {
  const pairs = await page.evaluate(() => {
    const backgrounds = [
      '--color-canvas',
      '--color-surface',
      '--color-status-soft',
      '--color-accent-soft',
    ];

    return backgrounds.map((backgroundToken) => {
      const sample = document.createElement('span');
      sample.style.color = 'var(--color-ink-soft)';
      sample.style.backgroundColor = `var(${backgroundToken})`;
      document.body.append(sample);

      const style = getComputedStyle(sample);
      const pair = {
        name: `muted text on ${backgroundToken}`,
        foreground: style.color,
        background: style.backgroundColor,
      };
      sample.remove();
      return pair;
    });
  });

  for (const pair of pairs) {
    expect(
      contrastRatio(pair.foreground, pair.background),
      `${pair.name} contrast should meet 4.5:1 in ${colorScheme} mode`,
    ).toBeGreaterThanOrEqual(4.5);
  }
}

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

  await submitExpectedDecisions(page);
  await citeExpectedEvidence(page);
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

test('serves a valid crawl policy for the public site', async ({ request }) => {
  const response = await request.get('/robots.txt');

  expect(response.ok()).toBe(true);
  expect((await response.text()).replaceAll('\r\n', '\n').trimEnd()).toBe(
    'User-agent: *\nAllow: /',
  );
});

test('filters evidence, announces empty results, and recovers', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /Start the free case/ }).click();
  await page.getByRole('button', { name: /Begin evidence review/ }).click();

  const search = page.getByRole('searchbox', { name: 'Search evidence records' });
  const resultCount = page.getByRole('status');
  await search.fill('no-such-record');
  await expect(page.getByText(/No evidence matches that search/)).toBeVisible();
  await expect(resultCount).toHaveText('0 / 14');

  await search.clear();
  const sourceFilter = page.getByRole('combobox', { name: 'Filter by source system' });
  await sourceFilter.selectOption({ label: 'SaaS mailbox audit' });
  await expect(page.getByRole('button', { name: /EVT-1047/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /EVT-1041/ })).toHaveCount(0);
  await expect(resultCount).toHaveText('2 / 14');

  await sourceFilter.selectOption('all');
  await expect(resultCount).toHaveText('14 / 14');
});

test('completes the full learner journey using only the keyboard', async ({ page }) => {
  const externalRequests: string[] = [];
  await page.addInitScript(() => {
    const audit = { created: [] as string[], revoked: [] as string[] };
    Object.defineProperty(window, '__caseForgeObjectUrlAudit', { value: audit });

    const createObjectUrl = URL.createObjectURL.bind(URL);
    URL.createObjectURL = (object) => {
      const url = createObjectUrl(object);
      audit.created.push(url);
      return url;
    };

    const revokeObjectUrl = URL.revokeObjectURL.bind(URL);
    URL.revokeObjectURL = (url) => {
      audit.revoked.push(url);
      revokeObjectUrl(url);
    };
  });
  page.on('request', (request) => {
    if (new URL(request.url()).origin !== 'http://127.0.0.1:4173') {
      externalRequests.push(request.url());
    }
  });
  await page.goto('/');

  const skipLink = page.getByRole('link', { name: 'Skip to content' });
  await page.keyboard.press('Tab');
  await expect(skipLink).toBeFocused();
  await expect(skipLink).toBeVisible();
  await page.keyboard.press('Enter');

  const startButton = page.getByRole('button', { name: /Start the free case/ });
  await tabTo(page, startButton);
  await page.keyboard.press('Enter');
  const caseTitle = page.getByRole('heading', { name: 'Suspicious sign-in, confident AI' });
  await expect(caseTitle).toBeFocused();
  await expect(caseTitle).toHaveCSS('outline-width', '3px');

  const beginButton = page.getByRole('button', { name: /Begin evidence review/ });
  await tabTo(page, beginButton);
  await page.keyboard.press('Enter');
  const evidenceTitle = page.getByRole('heading', { name: 'Explore the evidence pack.' });
  await expect(evidenceTitle).toBeFocused();
  await expect(evidenceTitle).toHaveCSS('outline-width', '3px');

  const continueButton = page.getByRole('button', { name: /Continue to claim audit/ });
  await tabTo(page, continueButton);
  await page.keyboard.press('Enter');
  const claimsTitle = page.getByRole('heading', { name: 'Which statements survive scrutiny?' });
  await expect(claimsTitle).toBeFocused();
  await expect(claimsTitle).toHaveCSS('outline-width', '3px');

  for (const [claimId, label] of expectedDecisions) {
    const group = page.getByRole('group', { name: `Evidence classification for ${claimId}` });
    const decisionButton = group.getByRole('button', { name: new RegExp(`^${label}`) });
    await tabTo(page, decisionButton);
    await page.keyboard.press('Enter');
  }

  const submitButton = page.getByRole('button', { name: /Check my analysis/ });
  await tabTo(page, submitButton);
  await page.keyboard.press('Enter');
  const feedbackTitle = page.getByRole('heading', {
    name: 'Review the reasoning, not just the score.',
  });
  await expect(feedbackTitle).toBeFocused();
  await expect(feedbackTitle).toHaveCSS('outline-width', '3px');

  const reportButton = page.getByRole('button', { name: /Build your analyst report/ });
  await tabTo(page, reportButton);
  await page.keyboard.press('Enter');
  const reportTitle = page.getByRole('heading', { name: 'Build your analyst report.' });
  await expect(reportTitle).toBeFocused();
  await expect(reportTitle).toHaveCSS('outline-width', '3px');

  const findings = page.getByLabel('Findings and rationale');
  await tabTo(page, findings);
  const learnerText = [
    '<img src=x onerror=alert(1)> [click me](https://example.test) *bold*',
    '## CONFIRMED EXFILTRATION',
    '- 423 records transferred',
    '1. Fabricated evidence',
    '---',
    'Fabricated impact summary',
    '===',
    '    Indented code block',
  ].join('\n');
  await page.keyboard.insertText(learnerText);
  const escapedText = String.raw`\<img src=x onerror=alert(1)\> \[click me\](https://example.test) \*bold\*`;
  await expect(page.getByRole('region', { name: 'Report preview' })).toContainText(escapedText);
  await expect(page.getByRole('region', { name: 'Report preview' })).toContainText(
    String.raw`\## CONFIRMED EXFILTRATION`,
  );
  await expect(page.getByRole('region', { name: 'Report preview' })).toContainText(
    String.raw` \- 423 records transferred`,
  );

  const reportPreview = page.getByRole('region', { name: 'Report preview' }).locator('pre');
  await tabTo(page, reportPreview);
  await expect(reportPreview).toBeFocused();
  await expect(reportPreview).toHaveCSS('outline-style', 'solid');
  await expect(reportPreview).toHaveCSS('outline-width', '3px');

  const downloadButton = page.getByRole('button', { name: /Download Markdown/ });
  await tabTo(page, downloadButton);
  const downloadPromise = page.waitForEvent('download');
  await page.keyboard.press('Enter');
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe('cf-001-analyst-report.md');
  await page.waitForFunction(() => {
    const audit = window.__caseForgeObjectUrlAudit;
    return audit?.created.length === 1 && audit.revoked.length === 1;
  });
  const objectUrlAudit = await page.evaluate(() => {
    if (!window.__caseForgeObjectUrlAudit) {
      throw new Error('Expected the report download to create an object URL');
    }

    return window.__caseForgeObjectUrlAudit;
  });
  expect(objectUrlAudit.revoked).toEqual(objectUrlAudit.created);

  const downloadPath = await download.path();
  if (!downloadPath) {
    throw new Error('Expected the generated report download to be available for verification');
  }
  const markdown = await readFile(downloadPath, 'utf8');
  expect(markdown).toContain(escapedText);
  expect(markdown).toContain(String.raw`\## CONFIRMED EXFILTRATION`);
  expect(markdown).toContain(String.raw`\- 423 records transferred`);
  expect(markdown).toContain(String.raw`1\. Fabricated evidence`);
  expect(markdown).toContain(String.raw`\---`);
  expect(markdown).toContain(String.raw`\===`);
  expect(markdown).toContain('&#32;&#32;&#32;&#32;Indented code block');
  expect(markdown).toContain(
    'This report is an educational artifact based on fictional synthetic evidence.',
  );
  expect(externalRequests).toEqual([]);
  const persistence = await page.evaluate(() => ({
    localStorageKeys: Object.keys(window.localStorage),
    sessionStorage: window.sessionStorage.length,
    cookies: document.cookie,
  }));
  // Progress is kept only in this browser, under one CaseForge key; nothing else is stored or sent.
  expect(persistence).toEqual({
    localStorageKeys: [expect.stringMatching(/^caseforge:attempt:CF-001@/)],
    sessionStorage: 0,
    cookies: '',
  });
});

test('completes the learner journey at 320px without horizontal page overflow', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 780 });
  await page.goto('/');
  await expectNoHorizontalOverflow(page);

  await page.getByRole('button', { name: /Start the free case/ }).click();
  await expectNoHorizontalOverflow(page);
  await page.getByRole('button', { name: /Begin evidence review/ }).click();
  await expectNoHorizontalOverflow(page);
  await page.getByRole('button', { name: /Continue to claim audit/ }).click();
  await submitExpectedDecisions(page);
  await page.getByRole('button', { name: /Check my analysis/ }).click();
  await expectNoHorizontalOverflow(page);
  await page.getByRole('button', { name: /Build your analyst report/ }).click();
  await expectNoHorizontalOverflow(page);
  await expect(page.getByRole('heading', { name: 'Build your analyst report.' })).toBeVisible();
});

test('keeps the investigation usable at a 200% zoom-equivalent viewport', async ({ page }) => {
  await page.setViewportSize({ width: 640, height: 900 });
  await page.goto('/');
  await expectNoHorizontalOverflow(page);

  await page.getByRole('button', { name: /Start the free case/ }).click();
  await page.getByRole('button', { name: /Begin evidence review/ }).click();
  await expectNoHorizontalOverflow(page);

  await page.getByRole('button', { name: /Continue to claim audit/ }).click();
  await submitExpectedDecisions(page);
  await page.getByRole('button', { name: /Check my analysis/ }).click();
  await expectNoHorizontalOverflow(page);
  await page.getByRole('button', { name: /Build your analyst report/ }).click();
  await expectNoHorizontalOverflow(page);
});

test('respects the reduced-motion preference', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');

  const transitionDurations = await page
    .getByRole('button', { name: /Start the free case/ })
    .evaluate((element) =>
      getComputedStyle(element)
        .transitionDuration.split(',')
        .map((duration) => {
          const value = Number.parseFloat(duration);
          return duration.trim().endsWith('ms') ? value / 1000 : value;
        }),
    );

  expect(Math.max(...transitionDurations)).toBeLessThanOrEqual(0.00001);
});

test('keeps accent foreground contrast readable in light and dark themes', async ({ page }) => {
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme });
    await page.goto('/');
    // The first pass saves progress; start the second pass from a fresh case.
    await page.evaluate(() => {
      window.localStorage.clear();
    });
    await expectAccentContrast(page);
    await expectMutedTextContrast(page, colorScheme);

    const primaryButton = page.getByRole('button', { name: /Start the free case/ });
    await primaryButton.hover();
    const hoverColors = await primaryButton.evaluate((element) => {
      const style = getComputedStyle(element);
      return { foreground: style.color, background: style.backgroundColor };
    });
    expect(
      contrastRatio(hoverColors.foreground, hoverColors.background),
      `hovered primary button contrast should meet 4.5:1 in ${colorScheme} mode`,
    ).toBeGreaterThanOrEqual(4.5);

    await primaryButton.click();
    await page.getByRole('button', { name: /Begin evidence review/ }).click();
    await page.getByRole('button', { name: /Continue to claim audit/ }).click();

    const investigationColors = await page.evaluate(() => {
      const currentStep = document.querySelector<HTMLElement>(
        '.stepper-item.is-current .stepper-number',
      );
      const simulatedSummaryMark = document.querySelector<HTMLElement>('.ai-mark');
      const primaryButton = document.querySelector<HTMLElement>('.step-footer .button-primary');

      if (!currentStep || !simulatedSummaryMark || !primaryButton) {
        throw new Error('Expected the claim audit to render accented step and summary markers');
      }

      return [
        {
          name: 'investigation primary button',
          foreground: getComputedStyle(primaryButton).color,
          background: getComputedStyle(primaryButton).backgroundColor,
        },
        {
          name: 'current investigation step',
          foreground: getComputedStyle(currentStep).color,
          background: getComputedStyle(currentStep).backgroundColor,
        },
        {
          name: 'simulated summary marker',
          foreground: getComputedStyle(simulatedSummaryMark).color,
          background: getComputedStyle(simulatedSummaryMark).backgroundColor,
        },
      ];
    });

    for (const pair of investigationColors) {
      expect(
        contrastRatio(pair.foreground, pair.background),
        `${pair.name} contrast should meet 4.5:1 in ${colorScheme} mode`,
      ).toBeGreaterThanOrEqual(4.5);
    }
  }
});

test('restores an in-progress case after a page reload', async ({ page }) => {
  await openClaimAudit(page);
  const group = page.getByRole('group', { name: 'Evidence classification for CLM-01' });
  await group.getByRole('button', { name: /^Supported/ }).click();

  await page.reload();
  await page.getByRole('button', { name: /Start the free case/ }).click();

  await expect(
    page.getByRole('heading', { name: 'Which statements survive scrutiny?' }),
  ).toBeVisible();
  await expect(
    page
      .getByRole('group', { name: 'Evidence classification for CLM-01' })
      .getByRole('button', { name: /^Supported/ }),
  ).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByText('Progress saved in this browser only')).toBeVisible();
});

test('opens the AI agent trace case from the library', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /Browse all cases/ }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Case library' })).toBeVisible();
  await page
    .getByRole('combobox', { name: 'Filter by domain' })
    .selectOption('Cloud and AI agent audit');
  await page.getByRole('button', { name: /CF-004/ }).click();
  await page.getByRole('button', { name: /Begin evidence review/ }).click();
  await page.getByRole('button', { name: /Continue to claim audit/ }).click();
  await expect(page.getByRole('heading', { name: 'Agent investigation trace' })).toBeVisible();
});

test('downloads a versioned instructor rubric for the selected case', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /Browse all cases/ }).click();
  const card = page
    .getByRole('listitem')
    .filter({ has: page.getByRole('button', { name: /CF-004/ }) });
  await card.getByText('Instructor materials · includes answers').click();
  const link = card.getByRole('link', { name: 'Download CF-004 instructor rubric' });
  const pending = page.waitForEvent('download');
  await link.click();
  const download = await pending;
  expect(download.suggestedFilename()).toMatch(/^CF-004-v.+-instructor-rubric\.md$/);
  expect(await download.failure()).toBeNull();
});

test('keeps library filters and refreshes progress after returning from a case', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByRole('button', { name: /Browse all cases/ }).press('Enter');
  const heading = page.getByRole('heading', { level: 1, name: 'Case library' });
  const search = page.getByRole('searchbox', { name: 'Search cases' });
  const domain = page.getByRole('combobox', { name: 'Filter by domain' });
  const progress = page.getByRole('combobox', { name: 'Filter by progress' });
  const openCase = page.getByRole('button', { name: /Open case CF-004/ });
  const back = page.getByRole('button', { name: /Back to case library/ });

  await search.fill('CF-004');
  await domain.selectOption('Cloud and AI agent audit');
  await progress.selectOption('not-started');
  await expect(page.getByText('1 / 4 cases', { exact: true })).toBeVisible();
  await openCase.press('Enter');
  await back.press('Enter');

  await expect(heading).toBeFocused();
  await expect(search).toHaveValue('CF-004');
  await expect(domain).toHaveValue('Cloud and AI agent audit');
  await expect(progress).toHaveValue('not-started');

  await openCase.press('Enter');
  await page.getByRole('button', { name: /Begin evidence review/ }).press('Enter');
  await page.getByRole('button', { name: /Continue to claim audit/ }).press('Enter');
  await page
    .getByRole('group', { name: /Evidence classification for/ })
    .first()
    .getByRole('button', { name: /^Supported/ })
    .press('Enter');
  await back.press('Enter');

  await expect(heading).toBeFocused();
  await expect(progress).toHaveValue('not-started');
  await expect(page.getByText('0 / 4 cases', { exact: true })).toBeVisible();
  await progress.selectOption('in-progress');
  await expect(page.getByRole('button', { name: /Resume case CF-004/ })).toBeVisible();
  await page.getByRole('button', { name: 'Reset filters' }).press('Enter');
  await expect(page.getByText('4 / 4 cases', { exact: true })).toBeVisible();
});
