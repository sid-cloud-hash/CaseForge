export type EvidenceDecision = 'supported' | 'contradicted' | 'not-established';

export interface EvidenceRecord {
  id: string;
  timestampUtc: string;
  sourceSystem: string;
  eventType: string;
  actor: string;
  target: string;
  action: string;
  outcome: string;
  details: string;
  limitation: string;
}

export interface TriageClaim {
  id: string;
  statement: string;
  context: string;
}

export interface ClaimAnswer {
  claimId: string;
  expectedDecision: EvidenceDecision;
  evidenceIds: string[];
  rationale: string;
  limitation: string;
  whyAlternativesAreWeaker: string;
}

/** Instructor-only: kept in each case's answer-key.ts, apart from learner-facing content. */
export type AnswerKey = ClaimAnswer[];

export interface CaseCoverage {
  includedSources: string[];
  notProvided: string[];
  interpretationWarning: string;
}

export interface CasePackage {
  id: string;
  version: string;
  title: string;
  difficulty: 'beginner' | 'intermediate' | 'advanced';
  estimatedMinutes: number;
  status: 'draft-pending-independent-review';
  syntheticNotice: string;
  scenario: string;
  learningObjectives: string[];
  triageSummary: {
    label: 'simulated-prewritten';
    text: string;
  };
  evidence: EvidenceRecord[];
  claims: TriageClaim[];
  coverage: CaseCoverage;
  scoring: {
    pointsPerClaim: number;
    method: string;
    interpretation: string;
  };
  provenance: {
    construction: string;
    reservedAddressReferences: string[];
  };
}

export interface ClaimResult {
  claimId: string;
  submittedDecision: EvidenceDecision | null;
  expectedDecision: EvidenceDecision;
  correct: boolean | null;
}

export interface GradingResult {
  complete: boolean;
  answeredCount: number;
  claimCount: number;
  correctCount: number;
  score: number | null;
  maximumScore: number;
  results: ClaimResult[];
}
