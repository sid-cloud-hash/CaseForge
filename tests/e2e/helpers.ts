import { expect, type Page } from '@playwright/test';
import { defaultCase } from '../../src/cases';
import type { EvidenceDecision } from '../../src/cases/types';
import { decisionOptions, labelText } from '../../src/lib/decisions';
import { grade } from '../../src/lib/grading/grade';

// Decisions come from the answer key of the case the app opens, not a hard-coded list.
const { casePackage, answerKey } = defaultCase;

export const expectedDecisions = answerKey.map(
  (answer) => [answer.claimId, labelText(answer.expectedDecision)] as const,
);

// One-wrong pattern: the first claim gets a different label; every other claim matches the key.
const oneWrong: Partial<Record<string, EvidenceDecision>> = Object.fromEntries(
  answerKey.map((answer, index) => [
    answer.claimId,
    index === 0
      ? decisionOptions.find((option) => option.value !== answer.expectedDecision)!.value
      : answer.expectedDecision,
  ]),
);
export const oneWrongDecisions = Object.entries(oneWrong).map(
  ([claimId, decision]) => [claimId, labelText(decision!)] as const,
);
export const oneWrongResult = grade(casePackage.claims, answerKey, casePackage.scoring, oneWrong);

export async function chooseDecisions(page: Page, decisions: readonly (readonly string[])[]) {
  for (const [claimId, label] of decisions) {
    const group = page.getByRole('radiogroup', { name: `Evidence classification for ${claimId}` });
    await group.getByRole('radio', { name: new RegExp(`^${label}`) }).check();
  }
}

export async function beginCase(page: Page) {
  await page.goto('/');
  await page.getByRole('button', { name: /Start the free case/ }).click();
}

export async function openEvidence(page: Page) {
  await beginCase(page);
  await page.getByRole('button', { name: /Begin evidence review/ }).click();
}

export async function openClaimAudit(page: Page) {
  await openEvidence(page);
  await page.getByRole('button', { name: /Continue to claim audit/ }).click();
}

export async function submitExpectedDecisions(page: Page) {
  await chooseDecisions(page, expectedDecisions);
}

export async function openFeedback(page: Page) {
  await openClaimAudit(page);
  await submitExpectedDecisions(page);
  await page.getByRole('button', { name: /Check my analysis/ }).click();
  await expect(
    page.getByRole('heading', { name: 'Review the reasoning, not just the score.' }),
  ).toBeVisible();
}

export async function openReportEditor(page: Page) {
  await openFeedback(page);
  await page.getByRole('button', { name: /Build your analyst report/ }).click();
  await expect(page.getByLabel('Findings and rationale')).toBeVisible();
}

export async function openEvidenceDrawer(page: Page, claimId: string) {
  const trigger = page.getByRole('button', { name: `View evidence for ${claimId}` });
  await trigger.click();
  const drawer = page.getByRole('dialog', { name: `Evidence for ${claimId}` });
  await expect(drawer).toBeVisible();
  return { trigger, drawer };
}
