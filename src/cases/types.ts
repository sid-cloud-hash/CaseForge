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
  /** The exact simulated triage-summary sentence this claim tests, if any. */
  triageSentence?: string;
}

export type CaseStatus = 'draft' | 'reviewed' | 'released';

/** How a simulated triage statement relates to the evidence. Shown only after submission. */
export type FailureMode =
  | 'faithful'
  | 'outcome-inversion'
  | 'config-as-effect'
  | 'unsupported-geolocation'
  | 'overclaimed-impact'
  | 'inference-as-fact'
  | 'hallucinated-artifact'
  | 'timeline-reorder'
  | 'actor-misattribution'
  | 'count-drift';

/** A reviewer-approved answer other than the expected one, and when it is acceptable. */
export interface AcceptableAlternative {
  decision: EvidenceDecision;
  evidenceIds: string[];
  condition: string;
}

export interface ClaimAnswer {
  claimId: string;
  expectedDecision: EvidenceDecision;
  evidenceIds: string[];
  rationale: string;
  limitation: string;
  whyAlternativesAreWeaker: string;
  acceptableAlternatives: AcceptableAlternative[];
  failureMode?: FailureMode;
}

/** Instructor-only: kept in each case's answer-key.ts, apart from learner-facing content. */
export type AnswerKey = ClaimAnswer[];

export interface CaseCoverage {
  includedSources: string[];
  notProvided: string[];
  interpretationWarning: string;
}

export interface CaseReviewer {
  name: string;
  role: string;
  reviewedOn: string;
  decision: 'approved' | 'changes-requested';
}

export interface CaseChange {
  version: string;
  date: string;
  summary: string;
}

export interface CaseReview {
  authoredOn: string;
  reviewers: CaseReviewer[];
  changeHistory: CaseChange[];
}

export interface CasePackage {
  id: string;
  version: string;
  title: string;
  difficulty: 'beginner' | 'intermediate' | 'advanced';
  estimatedMinutes: number;
  status: CaseStatus;
  review: CaseReview;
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
