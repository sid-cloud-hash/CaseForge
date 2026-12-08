import { readFile } from 'node:fs/promises';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { defaultCase } from '../../src/cases';
import { decisionOptions } from '../../src/lib/decisions';
import { safeFilename } from '../../src/lib/report/report';
import {
  chooseDecisions,
  expectedDecisions,
  oneWrongDecisions,
  oneWrongResult,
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
    const channels = color.match(/\d+(?:\.\d+)?/g);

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

test(
  'completes the full learner journey using only the keyboard',
  { tag: '@privacy' },
  async ({ page, baseURL }) => {
    const externalRequests: string[] = [];
    const nonGetRequests: string[] = [];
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
      if (new URL(request.url()).origin !== new URL(baseURL ?? '').origin) {
        externalRequests.push(request.url());
      }
      if (request.method() !== 'GET') {
        nonGetRequests.push(`${request.method()} ${request.url()}`);
      }
    });
    await page.goto('/');

    const skipLink = page.getByRole('link', { name: 'Skip to content' });
    // React renders after the load event; tabbing earlier focuses nothing.
    await expect(skipLink).toBeAttached();
    await page.keyboard.press('Tab');
    await expect(skipLink).toBeFocused();
    await expect(skipLink).toBeVisible();
    await page.keyboard.press('Enter');

    const startButton = page.getByRole('button', { name: /Start the free case/ });
    await tabTo(page, startButton);
    await page.keyboard.press('Enter');

    const beginButton = page.getByRole('button', { name: /Begin evidence review/ });
    await tabTo(page, beginButton);
    await page.keyboard.press('Enter');

    const continueButton = page.getByRole('button', { name: /Continue to claim audit/ });
    await tabTo(page, continueButton);
    await page.keyboard.press('Enter');

    for (const [claimId, label] of expectedDecisions) {
      const group = page.getByRole('radiogroup', {
        name: `Evidence classification for ${claimId}`,
      });
      // Tab enters an unchecked radio group on its first option; arrows move and select.
      await tabTo(page, group.getByRole('radio').first());
      await page.keyboard.press('Space');
      const index = decisionOptions.findIndex((option) => option.label === label);
      for (let step = 0; step < index; step += 1) {
        await page.keyboard.press('ArrowDown');
      }
      await expect(group.getByRole('radio', { name: new RegExp(`^${label}`) })).toBeChecked();
    }

    const submitButton = page.getByRole('button', { name: /Check my analysis/ });
    await tabTo(page, submitButton);
    await page.keyboard.press('Enter');

    const reportButton = page.getByRole('button', { name: /Build your analyst report/ });
    await tabTo(page, reportButton);
    await page.keyboard.press('Enter');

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
    expect(nonGetRequests).toEqual([]);
    const persistence = await page.evaluate(async () => ({
      localStorage: window.localStorage.length,
      sessionStorage: window.sessionStorage.length,
      cookies: document.cookie,
      indexedDbDatabases: (await indexedDB.databases()).length,
    }));
    expect(persistence).toEqual({
      localStorage: 0,
      sessionStorage: 0,
      cookies: '',
      indexedDbDatabases: 0,
    });
  },
);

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

test('exports a one-wrong analysis at 320px without horizontal page overflow', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 780 });
  await openClaimAudit(page);
  await chooseDecisions(page, oneWrongDecisions);
  await page.getByRole('button', { name: /Check my analysis/ }).click();
  await expect(page.locator('.score-ring strong')).toHaveText(String(oneWrongResult.score));
  await expect(page.locator('.feedback-status', { hasText: 'Review' })).toHaveCount(1);
  await expectNoHorizontalOverflow(page);

  await page.getByRole('button', { name: /Build your analyst report/ }).click();
  await page.getByLabel('Findings and rationale').fill('Narrow-screen learner findings.');
  await expectNoHorizontalOverflow(page);

  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: /Download Markdown/ }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe(
    `${safeFilename(defaultCase.casePackage.id)}-analyst-report.md`,
  );
  const path = await download.path();
  if (!path) {
    throw new Error('Expected the report download to be available');
  }
  const markdown = await readFile(path, 'utf8');
  expect(markdown).toContain(
    `- Claim-label score: ${oneWrongResult.score}/${oneWrongResult.maximumScore} (practice rubric only)`,
  );
  expect(markdown.match(/Differs from the answer key/g)).toHaveLength(1);
  expect(markdown).toContain('Narrow-screen learner findings.');
  await expectNoHorizontalOverflow(page);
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
