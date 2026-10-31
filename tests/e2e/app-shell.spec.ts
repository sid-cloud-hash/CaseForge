import { expect, test, type Page } from '@playwright/test';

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

test('keeps accent foreground contrast readable in light and dark themes', async ({ page }) => {
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme });
    await page.goto('/');
    await expectAccentContrast(page);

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
