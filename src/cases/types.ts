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

export interface CaseCoverage {
  includedSources: string[];
  notProvided: string[];
  interpretationWarning: string;
}

/** One step of a simulated (prewritten) AI agent investigation trace. */
export interface AgentTraceStep {
  id: string;
  tool: string;
  input: string;
  output: string;
  /** Evidence IDs the simulated agent claims this step relied on. May be wrong on purpose. */
  citedEvidenceIds: string[];
}

/** A phrase that overstates what this case's evidence can establish. `pattern` is a case-insensitive regular expression literal without the global or sticky flag. */
export interface OverclaimCheck {
  pattern: RegExp;
  message: string;
}

export interface CasePackage {
  id: string;
  version: string;
  title: string;
  domain: string;
  skills: string[];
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
  agentTrace?: AgentTraceStep[];
  evidence: EvidenceRecord[];
  claims: TriageClaim[];
  answerKey: ClaimAnswer[];
  coverage: CaseCoverage;
  scoring: {
    /** Points for the expected classification of one claim. */
    labelPoints: number;
    /** Points for citing only relevant evidence for one claim; half (rounded down) if relevant and irrelevant records are mixed. */
    citationPoints: number;
    method: string;
    interpretation: string;
  };
  reportGuidance: {
    referenceAssessment: string;
    referenceConfidence: string;
    referenceNextSteps: string;
    referenceLimitations: string;
    overclaimChecks: OverclaimCheck[];
  };
  provenance: {
    construction: string;
    reservedAddressReferences: string[];
  };
}

export interface Submission {
  decisions: Partial<Record<string, EvidenceDecision>>;
  citations: Partial<Record<string, string[]>>;
}

export type CitationCredit = 'full' | 'partial' | 'none';

export interface ClaimResult {
  claimId: string;
  submittedDecision: EvidenceDecision | null;
  expectedDecision: EvidenceDecision;
  correct: boolean | null;
  matchedCitations: string[];
  extraCitations: string[];
  citationCredit: CitationCredit;
  points: number;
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
