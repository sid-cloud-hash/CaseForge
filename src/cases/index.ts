import * as case001 from './case-001';
import type { AnswerKey, CasePackage } from './types';

export interface CaseModule {
  casePackage: CasePackage;
  answerKey: AnswerKey;
}

export interface CaseEntry extends CaseModule {
  id: string;
  title: string;
  /** Short subject label for the landing-page card. */
  domain: string;
  /** Claim whose simulated triage sentence the landing page quotes. */
  previewClaimId: string;
  load: () => Promise<CaseModule>;
}

// shortcut: case modules are imported statically, so the landing page and the
// investigation render without a loading state, and load() resolves that same module.
// One small case does not justify code splitting. When the bundle grows, drop the static
// import, make load() `() => import('./case-001')` and render App through React.lazy/Suspense.
// (Keeping both a static and a dynamic import makes Vite warn and still bundle it eagerly.)
export const defaultCase: CaseEntry = {
  id: case001.casePackage.id,
  title: case001.casePackage.title,
  domain: 'Identity and SaaS',
  previewClaimId: 'CLM-05',
  casePackage: case001.casePackage,
  answerKey: case001.answerKey,
  load: () => Promise.resolve(case001),
};

export const cases: CaseEntry[] = [defaultCase];
