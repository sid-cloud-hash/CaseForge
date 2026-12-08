# CaseForge — Product Assessment and Transformation Plan

**Date:** 8 December 2026 · **Repository state assessed:** `main` @ `febd6cb` (branch `claude/nice-goldberg-9sxwxa`, clean working tree, no uncommitted work) · **Mode:** assessment only. No code, dependency, Git or GitHub changes were made.

**Evidence labels used throughout:** **[V]** verified from repository/GitHub/CI · **[R]** web research (source listed in §6) · **[J]** engineering/product judgement · **[A]** assumption needing validation.

**Verification limits.** Installing dependencies locally was refused (`npm ci` was blocked, which matches your "no installs" rule). So I did **not** run lint, typecheck, tests or build myself. Check status comes from GitHub Actions: the CI and Windows-installer workflows **passed on `main` @ `febd6cb` (31 Oct 2026)**, and open PR #17 most recently passed (2 Dec 2026) after an earlier failure. I did not open the running app in a browser.

---

## 1. Executive assessment

**The most important finding is that the brief describes a different category from the product.** The brief evaluates CaseForge as case-management / digital-evidence software for working investigators: chain of custody, evidence storage, multi-user cases, RBAC. That is not what CaseForge is or was ever meant to be. Every governing document [V] defines it as an **educational SOC-investigation practice product**: learners judge prewritten "AI triage" claims against a **synthetic** evidence pack and write a report. Its own rules (AGENTS.md, ADR-002/005) forbid a backend, accounts, persistence, live AI and real telemetry in the MVP.

That leaves two different products you could build:

| Path | What it is | Market reality |
|---|---|---|
| **A. Stay the course: "AI-output audit" training** (recommended) | Train analysts to verify AI/agent SOC conclusions against evidence | Crowded general SOC-training market, but the specific "audit the AI's claims" skill is newly in demand and not owned by any one product [R] |
| **B. Pivot to a professional case-management tool** | Working investigators manage real cases and evidence | Competes with mature, free open-source tools (TheHive, DFIR-IRIS) and SOAR/SIEM case modules [J, from my knowledge, not researched this session]. Needs a backend, auth, a real evidence store and a legal-grade custody story. That is a different company. |

**Recommendation [J]:** Path A. The existing code, content standard and docs are strong groundwork for A and are worth almost nothing for B. Your own Issue #18 already points at A ("AI Incident Evidence Audit workbench"). Treat the case-management items in the brief (custody, RBAC, encryption at rest, evidence vaults) as **rejected for now**, not deferred. Revisit only if customer interviews show learners and instructors need them.

**Where it stands today:** a well-engineered, honest, accessible **single-case demo**. Quality is high for its size; the product is small: **1 case, 14 evidence records, 5 claims** [V]. Overall maturity is **3.6 / 10** as a commercial product. It is portfolio-ready, pilot-ready with about 4–6 weeks of focused work, and far from commercial launch. The blockers are content volume and independent review, not technology.

---

## 2. Original vision (from repo docs)

1. **Problem:** learners practise tools and alert recognition but not *challenging confident incident summaries* (PRODUCT_BRIEF).
2. **Customer:** early-career / aspiring SOC analysts first. Instructors, bootcamps and training providers later.
3. **Professionals served:** L1–L2 SOC analysts. Indirectly, the people who supervise AI-assisted triage.
4. **Workflow:** brief → explore evidence → classify claims (supported / contradicted / not established) → evidence-linked feedback → write and export a report.
5. **Differentiator:** grading **epistemic calibration** (facts vs inference vs unknowns) rather than flag-capture, with transparent rationale and stated limitations for every claim.
6. **Promised but not implemented:** practitioner review of CF-001; Cloudflare Pages deployment (ADR-003 "pending"); learner user testing (MVP step 6); multi-case library, timeline, hypothesis ledger, agent tool-trace audit and progress tracking (Issue #18 roadmap).
7. **Demonstration-only:** the landing-page metrics "14 / 05 / 25" are hard-coded in `src/App.tsx` rather than read from the case data. They are correct today [V] but will drift.
8. **Genuinely operational:** see §3.
9. **Deviation from vision:** small. The Tauri Windows installer (ADR-008) and a large quality-reporting system (Phase 7, `scripts/quality-report.mjs`) took effort before any second case or user test existed. That is a priority deviation, not a scope violation.
10. **Missing that a user would expect:** progress that survives a page refresh, more than one case, any feedback on the report they wrote, a hosted URL.

---

## 3. Advertised capability vs implementation

| Capability (source) | Status | Evidence |
|---|---|---|
| Overview/landing explaining purpose and limits (MVP #1) | **Fully implemented and verified** | `App.tsx`; e2e and axe tests [V] |
| One playable synthetic case (MVP #2) | **Fully implemented**; content **unverified by a practitioner** | `case.ts`; CASE_001_REVIEW checklist all unchecked [V] |
| Searchable/filterable evidence with IDs and UTC timestamps (#3) | **Fully implemented** (text search plus source filter) | `EvidenceExplorer`; no sort, no timeline view [V] |
| Three-label claim classification (#4) | **Fully implemented** | `ClaimReview`, `EvidenceDecision` type [V] |
| Evidence-linked feedback with rationale and limitation (#5) | **Fully implemented** | `ResultsView`, `answerKey` fields [V] |
| Transparent deterministic scoring (#6) | **Fully implemented**, but **narrow**: 5 binary-correct claims, no partial credit, no grading of evidence citations | `grading.ts` [V] |
| Report builder (#7) | **Partially implemented**: free text, **not assessed at all**; prefilled with model-answer text (`initialReport`), which weakens learning | `Investigation.tsx:39-44` [V] |
| Safe Markdown export (#8) | **Fully implemented**; escaping tested | `downloadMarkdown`, escape tests [V] |
| Keyboard, responsive, reduced motion (#9) | **Implemented and automated-tested** (axe, 320px, 200% zoom, keyboard-only journey); **no manual screen-reader review** | `tests/e2e/*` [V]; QUALITY_BASELINE [V] |
| Automated tests for case, grading, report (#10) | **Implemented**; passing in CI | CI green on `main` [V] |
| "AI triage" | **Simulated and clearly labelled** "Prewritten simulation", as required | `triageSummary.label` [V] |
| Cloudflare Pages deployment | **Documented but unimplemented** | README: "does not configure deployment" [V] |
| Windows desktop installer | **Partially implemented**: unsigned CI artifact, not released; installed offline flow unverified | ADR-008, QUALITY_BASELINE [V] |
| Practitioner review / learner testing | **Missing** | [V] |
| Progress persistence | **Missing by design**; refreshing loses a 25-minute session | grep shows no storage [V] |
| Multi-case library, timeline, hypothesis ledger, AI tool-trace audit | **Documented (Issue #18) but unimplemented** | [V] |

---

## 4. Feature audit: specific deficiencies

1. **Work loss** [V]: all state lives in `useState` in `Investigation.tsx`. A refresh, closed tab or accidental Back throws away decisions and report text. There is no `beforeunload` guard. This is the most user-hostile defect.
2. **Single-case hard-wiring** [V]: `gradeCase001` imports `case001` directly, and `Investigation` imports `case001`. Case 2 would need a refactor of grading and of the 922-line component.
3. **Prefilled report** [V]: `initialReport` already contains the expert assessment, confidence and limitations. Learners can export a "good" report without thinking, and the product's core learning outcome (write defensible notes) goes unexercised.
4. **Grading ignores reasoning** [V]: a lucky guess scores the same as a cited, reasoned answer. Learners never record *which* evidence they relied on, even though "cite evidence IDs" is a stated outcome (PRODUCT_BRIEF).
5. **Too few claims for a meaningful score** [J]: 5 claims with 3 labels, and 3 of the 5 expected labels are "not established". Learners can game it with the heuristic "AI is usually overclaiming → pick not established" (60%).
6. **No timeline or entity view** [V]: the evidence is a list. Chronology is the main SOC reasoning aid and it is missing.
7. **Monolith component** [V]: `Investigation.tsx` (922 lines) holds 6 sub-components, report generation and download. Manageable now; it will block multi-case work.
8. **Hard-coded marketing numbers** [V]: `App.tsx` preview metrics.
9. **No deployed URL** [V]: nobody outside the repo can try it, so no user evidence can exist.
10. **Process overhead vs product** [J]: roughly 1,600 lines of process docs plus the quality-report engine, against roughly 1,700 lines of product source. The quality system is good; more of it is not the bottleneck.

---

## 5. Professional scorecard (scored as a commercial **training** product, its true category)

| # | Dimension | Score | Evidence / gap | What 9–10 needs |
|---|---|---:|---|---|
| 1 | Usefulness | 4 | A genuine, well-built skill drill, but one 25-minute case with no replay value | 15–30 reviewed cases across identity, endpoint, email, cloud and AI-agent traces |
| 2 | Functional completeness | 4 | MVP loop complete [V]; no persistence, report not assessed | Persistence, citation capture, report rubric, multi-case |
| 3 | Workflow efficiency | 6 | Linear stepper, clear [V] | Split-pane claim ↔ evidence, pin evidence to a claim, keyboard shortcuts |
| 4 | Ease of use | 7 | Plain language, explicit hints [V] | Usability-test evidence |
| 5 | UI/UX quality | 6 | Coherent tokens, light/dark themes [V]; list-only evidence | Timeline, side-by-side view |
| 6 | Architecture | 7 | Right for the stage: static, typed data model [V] | Case-package schema plus loader; generic grader |
| 7 | Code quality | 7 | Strict TS, lint, format, tests [V] | Break up the 922-line component; schema validation |
| 8 | Security | 8 | No backend, no unsafe HTML, escaping tests, read-only CI [V]. Small attack surface by design | Content Security Policy headers at deploy time; signed installer |
| 9 | Privacy | 9 | Nothing transmitted or stored [V] | Keep it that way when persistence arrives (local-only) |
| 10 | Data management | 2 | No save, import or backup | Local autosave, export/import of an attempt as JSON |
| 11 | Reliability | 5 | CI green [V]; work loss on refresh | Autosave, plus error boundary |
| 12 | Performance | 8 | ~80 KB gzip JS [V] | Budget asserted in CI |
| 13 | Scalability | 5 | Static scales trivially; *content* scaling blocked by hard-wiring | Case packages as data |
| 14 | AI capabilities | 1 | Simulated text only. This is correct per ADR-005, but there is no AI value yet | See §9 |
| 15 | Automation | 2 | None for the learner; CI automation strong | Auto-generated feedback on citations |
| 16 | Integrations | 1 | None | LMS export (SCORM/LTI) only for the instructor segment |
| 17 | Reporting / analytics | 3 | Markdown export only; no learner analytics | Per-skill breakdown and attempt history (local) |
| 18 | Interoperability | 3 | Markdown out | JSON attempt export; documented case-package format |
| 19 | Documentation | 8 | Extensive and honest [V] | User-facing help |
| 20 | Deployment | 3 | CI only; no hosting [V]; unsigned installer | Pages live; signing if the desktop app is kept |
| 21 | Maintainability | 7 | Small, tested [V] | Modularise before case 2 |
| 22 | Accessibility | 7 | axe + keyboard + zoom tests [V]; no manual screen-reader review | Manual NVDA/VoiceOver pass |
| 23 | Commercial readiness | 1 | No validated customer, no payment, unreviewed content | §13 |
| 24 | Differentiation | 5 | Concept differentiated [R]; execution too thin to prove it | 10+ cases plus AI-trace audit |

**Weighting [J]:** for a training product, content and learning value dominate. Usefulness, completeness, differentiation and commercial readiness count ×3. UX, reliability, data management and AI count ×2. Everything else counts ×1. **Weighted maturity: about 3.6 / 10** (an unweighted mean of 4.9 overstates it, because engineering polish is high where it matters least).

---

## 6. Competitor landscape (researched 8 Dec 2026)

**Category:** hands-on defensive / SOC analyst skills training. CaseForge is a narrow entrant focused on *reasoning calibration and auditing AI conclusions*.

| Competitor | Purpose / users | Key features (from sources) | AI | Pricing (public evidence) | Strength | Weakness vs CaseForge's niche |
|---|---|---|---|---|---|---|
| **TryHackMe (SOC Simulator)** | L1–L2 SOC; individuals and business | SOC Sim scenarios; you triage alerts and write case reports; failing a true-positive misclassification fails the scenario | **AI gives qualitative feedback on case reports** | Personal Premium ~$10/mo (TryHackMe's own comparison); SOC Sim full catalogue is a **business** plan, "pricing on request" | Huge content library, brand | Grades alert triage, not auditing an AI's claims |
| **Hack The Box (Sherlocks, SOC Range; absorbed LetsDefend)** | Individuals to enterprise | Sherlocks DFIR investigations; SOC Range alert simulator built on LetsDefend tech, Q4 2026; LetsDefend annual plans ended | Not established in sources | PRO $49/mo or $490/yr (HTB blog); Enterprise from ~$250/seat on G2 (third-party) | Depth and enterprise sales | Heavy, tool-centric |
| **CyberDefenders** | Blue-team learners, enterprise | Browser-based blue-team labs (DFIR, threat hunting); learning tracks | Not established | No public list price; enterprise by quote | Realistic artefacts | Flag/answer-based scoring |
| **Blue Team Labs Online (Security Blue Team)** | Blue-team learners | Investigations and challenges; free tier 10 lab-hours; Pro unlimited | Not established | Pro ~£15/mo or £144/yr (FitGap, third-party, may be stale) | Cheap, good investigations | Same: answer-capture scoring |
| **Immersive Labs (Immersive One)** | Enterprise workforce | Labs, cyber range, **"Agentic SOC Exercises", "Agent Validation Harness"**, OWASP Agentic Security 2026 lab collection; Forrester Wave leader Q1 2026 (vendor claim) | Strong AI-era positioning | Enterprise, unpublished | Directly targets the AI-SOC era, enterprise | Enterprise-only; not available to individuals |
| **Indirect: AI-SOC vendors (Dropzone, Prophet, SentinelOne Purple AI)** | SOC teams | AI agents investigate alerts | Core | Enterprise | Thought leadership now says analysts must **trace AI claims to source records** and work alerts "cold" before seeing the AI verdict (SentinelOne, TryHackMe, Dark Reading) | They create the need for CaseForge's skill; they do not train it |

**Not researched this session (named from model knowledge only, unverified):** TheHive, DFIR-IRIS (open-source case management, relevant only to Path B); SANS courses (premium, instructor-led).

### Comparison matrix (● strong ◐ partial ○ none; competitor cells limited to what the sources showed, "?" = not established)

| | CaseForge | TryHackMe | HTB | CyberDefenders | BTLO | Immersive |
|---|---|---|---|---|---|---|
| Content volume | ○ (1 case) | ● | ● | ● | ● | ● |
| Investigation realism | ◐ | ● | ● | ● | ● | ● |
| Auditing AI-generated claims | ● (concept) | ◐ (AI grades you) | ? | ? | ? | ● (agentic exercises) |
| Explains *why* (rationale + limitation) | ● | ◐ | ? | ? | ? | ? |
| Report writing assessed | ○ | ● (AI feedback) | ? | ? | ? | ? |
| Progress / accounts | ○ | ● | ● | ● | ● | ● |
| Team / instructor features | ○ | ● | ● | ● | ? | ● |
| Privacy (no account, nothing sent) | ● | ○ | ○ | ○ | ○ | ○ |
| Offline / desktop | ◐ | ○ | ○ | ○ | ○ | ○ |
| Price to learner | Free | Low | Mid | ? | Low | Enterprise |

**Table-stakes CaseForge lacks:** content volume, saved progress, some assessment of written output, a hosted URL.
**Where CaseForge can genuinely be better:** (1) a calibration-first rubric (supported / contradicted / not established / *overconfident* / *fabricated citation*); (2) AI agent **tool-trace** auditing aimed at individuals, not only enterprises; (3) radical privacy and offline use, useful for classrooms and air-gapped teams; (4) short 20–30 minute cases versus multi-hour labs.
**Expensive and not worth copying:** VM-based ranges, live SIEMs, large gamified communities, certifications.
**Adoption gap:** Immersive and TryHackMe are already moving onto "AI-era SOC" messaging [R]. The window for the niche is real but **closing**, so speed of content matters more than features.

---

## 7. Major competitive gaps (ranked)
1. Content: 1 case versus thousands. 2. No independent content review, which is a credibility gap. 3. No persistence or progress. 4. Written reasoning not assessed (TryHackMe assesses it with AI). 5. No hosted presence. 6. No instructor or cohort path, which is where the money is in training [J].

---

## 8. Product transformation (scoped to Path A)

**A. Functional workflows to add:** local autosave (IndexedDB/localStorage) of the attempt, plus "Reset attempt" with confirmation; export/import attempt as JSON; `beforeunload` guard; case library screen (search/filter by domain, difficulty, review status); **evidence citation per claim** (learner pins EVT IDs); timeline view (sort by `timestampUtc`, colour by source); an empty report editor with a guided template (prefilled text removed); an error boundary.
**B. "Case management":** only *learner-side* analogues: hypothesis ledger, pinned evidence, notes per claim. **Reject:** case lifecycle, task assignment, document management and cross-case search for real cases.
**C. Security and trust:** the right model is **content integrity and honesty**, not chain of custody. Steps: a case-package JSON Schema with validation in CI; a review-status badge driven by data; SHA-256 of each case package shown in the "About this case" panel so instructors know which version learners used; CSP and security headers via Pages `_headers`; signed desktop builds only if desktop is kept. **Reject:** auth, RBAC, encryption at rest and audit trails until there is server-side data (there is none).
**D. Reporting:** report builder generates sections *from the learner's own* decisions and citations, with no hard-coded expert text. Add a per-skill feedback summary (attribution, MFA interpretation, impact claims). PDF later, via browser print CSS (no library).
**E. Integrations:** none for individuals. For instructors only after validation: a static **case-package format** that instructors can author, then LTI 1.3/SCORM. LTI needs a backend, so it is a P3 gate.

---

## 9. AI opportunity assessment

Principle: CaseForge teaches *distrust* of unverified AI output, so its own AI must be the most transparent in the category. Deterministic code first.

| Capability | Problem solved | Architecture | Human check | Complexity / cost | Verdict |
|---|---|---|---|---|---|
| **Prewritten AI triage and synthetic agent tool-traces** (deterministic content) | The core exercise material | Static data in case packages | Practitioner review of the case | Low / $0 | **Do now (P0)**. Not live AI, so it must stay labelled "simulated" |
| **Report feedback (rubric-grounded)** | Written reasoning is currently unassessed; TryHackMe already offers this | Optional, user-configured provider (bring-your-own key **or** local Ollama/LM Studio endpoint). Structured JSON output against a fixed rubric: cites EVT IDs? overclaims attribution? preserves unknowns? Feedback validated against the case's known evidence IDs (reject any cited ID not in the pack) | Clearly marked "AI feedback, may be wrong"; never changes the deterministic score | Medium / user's own tokens | **P2**, opt-in, off by default. Explicit consent dialog naming the provider and exactly what is sent (the report text plus the synthetic case, never anything else) |
| **Deterministic report checks** (no LLM) | 80% of the value above for free | Regex/AST checks: EVT IDs cited exist; phrases like "confirmed exfiltration" or "originated in Moscow" flagged as unsupported for this case | None needed | Low / $0 | **P1**, before any LLM |
| **AI-assisted case authoring (instructor/internal)** | Content volume is the real bottleneck | Offline script: LLM drafts synthetic evidence and claims → schema validation → integrity tests → **mandatory human practitioner review** | Required, always | Medium | **P2, internal tooling**. Biggest commercial lever; never shipped unreviewed |
| **Live "AI analyst" that learners interrogate** | Realistic practice in auditing real model behaviour | Same provider layer, temperature 0, grounded only in the case pack; logs of model output shown as the thing to audit | Learner *is* the verifier | High: non-determinism makes grading unfair | **P3 / experimental only** |
| NL case search, summarisation, anomaly detection, relationship discovery | Not real problems at 14 records per case | n/a | n/a | n/a | **Reject** |

**Provider layer (when P2 starts):** one `AiProvider` interface (`complete(messages, jsonSchema) → result | error`) with two adapters: OpenAI-compatible HTTP (which covers Ollama, LM Studio and most hosted providers) and Anthropic. The key is stored only in the desktop app (Tauri secure storage), or for the session only in the web app. Prompt-injection defence: learner text goes in a delimited data field, the output schema is enforced, and cited IDs are validated. No calls without per-use consent. **This needs an ADR amending ADR-005 before implementation.**

---

## 10. Security and privacy assessment
Current posture is strong for its scope [V]: no network calls, no storage, React escaping, Markdown escaping tests, read-only CI permissions, zero npm audit findings at baseline. Risks: (1) the unsigned Windows installer will trigger SmartScreen and teaches users to bypass warnings, so either sign it or stop distributing it; (2) adding persistence must stay local and clearable, with a "Delete all local data" control; (3) a future BYO-key AI feature is the first real data-egress path and needs the consent design above; (4) the answer key is public by design, which is fine for free formative cases and **must not** protect paid content (ADR-006 already says this). Paid cases would need server-side entitlement, the first legitimate reason for a backend.

## 11. Architecture recommendation

| Option | Fit |
|---|---|
| Local-first static web app (current) | **Best for now.** Free hosting, no data liability, matches privacy positioning |
| Cloud SaaS | Needed **only** for paid entitlements, instructor cohorts and cross-device progress. Not yet validated |
| Hybrid | **Target end-state:** static app plus a thin backend (auth, entitlement-gated case delivery, cohort results) only when an instructor pilot pays |
| Desktop (Tauri) | Keep **only** if interviews show offline or air-gapped demand. Otherwise it is maintenance cost (Rust toolchain, signing) with little benefit |

The frontend-only architecture **can** support everything in P0–P2. It **cannot** support protected paid content, instructor gradebooks or cross-device sync. Those are the explicit triggers for a backend. When triggered, choose a managed BaaS (e.g. Supabase, as ADR-002 anticipates) over custom services: one database, row-level security, and no microservices.

Concrete refactor before case 2: `src/cases/<id>/case.json` plus a `CasePackage` schema (zod or a hand-written validator), a generic `gradeCase(pkg, submission)`, and `Investigation` split into `features/{library,evidence,claims,feedback,report}`.

## 12. UX/UI assessment
Strengths [V]: strong hierarchy, honest labelling, accessible stepper, responsive down to 320px. Problems: (1) claim review and evidence are separate steps, so learners must remember evidence across screens; use a split pane with a claim on the left and filtered evidence on the right, plus "pin to claim"; (2) there is no chronology view; (3) the prefilled report undermines the exercise; (4) the landing page is marketing-style for a product with one case; once a library exists, the first screen after the landing should be "Continue / Case library"; (5) no "resume" affordance. Design system: keep the existing tokens; add only table, timeline-row, badge (review status, label) and split-pane components. No UI library needed.

## 13. Commercial opportunity
- **Who might pay [A]:** (1) bootcamp and university instructors who need short, reviewable reasoning exercises with transparent rubrics. This is the strongest hypothesis: privacy-preserving, no student accounts, fits a 1-hour class. (2) SOC managers onboarding juniors onto AI-assisted triage. (3) Individual learners; weakest, because TryHackMe and BTLO already sell low-priced subscriptions in the ~$10–20/month band [R].
- **Why switch:** not "more labs". Instead: *the only short-form, rubric-transparent exercises specifically about auditing AI SOC output, usable without accounts.*
- **Essential before charging:** ≥10 practitioner-reviewed cases, saved progress, report assessment (deterministic at minimum), hosted site, refund-able payment via a merchant of record (ADR-004 notes an India-based seller; a merchant of record handles VAT/GST).
- **Pricing hypotheses (unvalidated):** free core cases; a paid case pack as a one-off purchase for individuals (anchor below the $49/month HTB PRO and near BTLO's price levels); per-cohort instructor licence. Validate with **10–15 instructor interviews**, a **2–3 cohort free pilot** measuring completion and instructor reuse intent, then a pre-sale or letter of intent before building payments.
- **Procurement barriers:** institutions will ask for accessibility conformance (manual audit), data-processing statements (easy: none collected), and content-review credentials.

---

## 14. Roadmap (small team + AI coding tools)

### P0 — Fundamental blockers (≈2–3 weeks)
| Item | Problem | Acceptance criteria / done when |
|---|---|---|
| P0-1 Deploy to Cloudflare Pages (already approved, ADR-003) | No one can use it | Public URL serves `main`; previews on PRs; `_headers` with CSP passes a securityheaders-style check |
| P0-2 Local autosave + reset + leave-guard | Work loss | Reload at any step restores decisions and report; "Reset" needs confirmation; e2e test covers reload |
| P0-3 Remove prefilled expert report; guided empty template | Learning outcome bypassed | Report fields start empty with hint text; model report shown only after export, as a comparison |
| P0-4 Independent practitioner review of CF-001 | Credibility | CASE_001_REVIEW checklist completed with reviewer role and date; changes merged |
| P0-5 Case-package schema + generic grader + derived landing metrics | Can't add case 2 | CF-001 loads from data; CI fails on schema violations; `App.tsx` metrics computed from data |

### P1 — Essential product (≈4–6 weeks)
| Item | Done when |
|---|---|
| P1-1 Evidence citation per claim plus split-pane claim/evidence view | Learner can pin ≥1 EVT per claim; feedback compares citations to the key |
| P1-2 Rubric v2: label + citation quality (partial credit), explained in the UI | Scoring doc updated; unit tests for each rule |
| P1-3 Timeline view | Evidence sortable by time; keyboard-navigable; axe-clean |
| P1-4 Deterministic report checks | Flags unknown EVT IDs and listed overclaim phrases; tests per case |
| P1-5 Case library + 4 more reviewed cases (endpoint, email/phishing, cloud, AI-agent tool-trace) | 5 reviewed cases live; each passes integrity tests |
| P1-6 Usability test with 5–8 learners (LEARNER_FEEDBACK_PROTOCOL exists) | Findings recorded; top 3 fixed |

### P2 — Differentiation
AI tool-trace audit as signature case type (labels: supported / contradicted / not established / fabricated-citation / overconfident) · opt-in BYO/local-LLM report feedback (new ADR) · internal AI-assisted case authoring pipeline with mandatory human review · per-skill local progress page · print-to-PDF report · 10+ total cases.

### P3 — Advanced (only after a paid pilot)
Thin backend for entitlements and cohorts · instructor dashboard · LTI 1.3 · live-model interrogation mode (experimental) · signed desktop build if offline demand is shown.

### Reject (for now)
Case-management lifecycle, evidence vaults, chain of custody, RBAC, multi-tenant SaaS, SIEM/SOAR integrations, NL search, anomaly detection, VM-based ranges, certifications or badges claiming job readiness, more investment in the quality-report engine.

---

## 15. Technical requirements (summary)
- **Case package:** `{id, version, status, reviewer?, evidence[], claims[], answerKey[], coverage, scoring, provenance, toolTrace?[]}`. Integrity tests assert: unique IDs, ISO-8601 UTC timestamps, every answer-key evidence ID exists, every claim has a key entry, all IPs in RFC 5737 ranges, all domains `.test`/`.example`.
- **State:** a single `attempt` object `{caseId, caseVersion, decisions, citations, report, updatedAt}` persisted under `caseforge:attempt:<id>@<version>`. A version mismatch means "case updated, start fresh?"
- **Grader:** a pure function with no imports of specific cases, golden-file tests per case.
- **AI (P2):** `AiProvider` interface; JSON-schema-validated output; consent record held in local settings; no network calls in tests (mocked).
- **Tests:** keep the current CI; add a reload-persistence e2e, schema-violation unit tests, and an axe scan per new view.

## 16. Professional acceptance criteria (pilot-ready definition)
A learner can open a URL, choose from ≥5 reviewed cases, close the tab mid-case and resume, cite evidence for every claim, receive feedback that explains label and citation quality, write their own report, get deterministic warnings on overclaims, export it, and delete their local data. Nothing is transmitted. Every case shows its review status and version. Automated checks pass in CI. A manual screen-reader pass is recorded.

## 17. Risks, costs, dependencies
- **Biggest risk:** content production and *qualified reviewer access*. Each case needs a SOC practitioner's time. Budget for paid reviewers [A: roughly a few hours per case].
- **Market timing:** Immersive and TryHackMe are moving into AI-era SOC training [R].
- **Running costs:** near $0 until a backend exists (Pages hosting) [A: verify current Cloudflare terms]. Code signing certificate is an annual cost if desktop is kept.
- **Dependencies:** P0-5 blocks P1-5; P0-4 blocks any paid offer; a new ADR blocks any live-AI work.

## 18. Preserve
Evidence-calibration philosophy and the three-label model · synthetic-data rules (RFC 5737, `.test`) · honest labelling of simulated AI · answer-key structure (rationale, limitation, why alternatives are weaker) · accessibility test suite · zero-data privacy stance · static architecture · CI discipline.

## 19. Redesign / replace / remove
Redesign: the claim ↔ evidence workflow (split pane) and the report step (no prefill). Replace: case-specific grader and hard-coded metrics. Reconsider: the Windows installer (keep only with demand evidence) and the scale of quality-reporting process docs. Remove: nothing yet.

## 20. What makes it genuinely different
"**Can you catch an AI analyst being wrong?**" Short, privacy-first, rubric-transparent cases where learners audit AI triage narratives and agent tool-traces, with credit for *justified uncertainty* and correct citations, not for guessing a flag. Competitors grade answers; CaseForge grades calibration. That claim holds only once 10+ reviewed cases exist.

## 21. Executive scorecard

| Evaluation | Score / 10 |
|---|---:|
| Original vision fulfillment | 6 |
| Functional completeness | 4 |
| Product usefulness | 4 |
| User experience | 6 |
| Architecture | 7 |
| Code quality | 7 |
| Security and privacy | 8 |
| AI maturity | 1 |
| Automation | 2 |
| Reporting | 3 |
| Integrations | 1 |
| Reliability | 5 |
| Performance | 8 |
| Competitive positioning | 4 |
| Commercial readiness | 1 |
| **Overall product maturity (weighted)** | **3.6** |

| Milestone | Readiness | What blocks it |
|---|---:|---|
| Portfolio | 7 | No public URL (P0-1) |
| Professional daily use | 1 | One case, nothing to use daily; daily-use is not the right goal for a training product |
| Pilot customer (instructor cohort) | 3 | P0 complete + 5 reviewed cases + usability test |
| Commercial launch | 1 | Validated willingness to pay, 10+ reviewed cases, payments via merchant of record, support process |
| Enterprise | 0 | Backend, SSO, admin and reporting, procurement documentation. Not recommended to pursue |

## 22. Distance to commercial readiness
Roughly **3–5 months** of focused small-team work, gated mainly by content review and customer validation, not code [J/A]. The engineering foundation is better than most products at this stage. What is missing is product substance (cases), the learner's own reasoning in the loop (citations, own report), persistence, and any market evidence.

---

## Sources (accessed 8 Dec 2026)
- [HTB: LetsDefend subscriptions](https://help.hackthebox.com/en/articles/14961689-letsdefend-subscriptions) · [LetsDefend → HTB](https://www.hackthebox.com/business/letsdefend-hackthebox) · [HTB PRO plan](https://www.hackthebox.com/blog/htb-pro-plan-announcement) · [HTB blue content expansion](https://www.hackthebox.com/blog/blue-content-expansion) · [HTB Sherlocks](https://www.hackthebox.com/blog/sherlocks) · [HTB business pricing](https://hackthebox.com/business/pricing) · [G2: HTB Enterprise pricing](https://www.g2.com/products/htb-enterprise-platform/pricing)
- [TryHackMe SOC Sim](https://tryhackme.com/soc-sim) · [SOC Sim help article](https://help.tryhackme.com/en/articles/10508054-soc-sim) · [TryHackMe business pricing](https://tryhackme.com/business/pricing) · [TryHackMe subscriptions compared 2026](https://tryhackme.com/resources/blog/cyber-security-training-subscriptions-compared-cost-features-roi-2026) · [TryHackMe: SOC skills when AI takes the first pass](https://tryhackme.com/resources/blog/the-soc-skills-teams-need-when-ai-takes-the-first-pass)
- [CyberDefenders blue team labs](https://cyberdefenders.org/blue-team-labs) · [CyberDefenders enterprise plans](https://help.cyberdefenders.org/en/articles/8698323-enterprise-offerings-and-plans) · [G2: CyberDefenders pricing](https://www.g2.com/products/cyberdefenders/pricing)
- [BTLO getting started](https://support.blueteamlabs.online/hc/en-gb/articles/27488518976412-Getting-Started-with-BTLO) · [FitGap: Security Blue Team](https://us.fitgap.com/products/security-blue-team)
- [Immersive platform](https://www.immersivelabs.com/platform) · [Immersive AI](https://immersivelabs.com/ai) · [Immersive Feb 2026 release notes](https://support.immersivelabs.com/hc/en-us/articles/43485994164241-February-2026-Release-Notes)
- [SentinelOne: analyst learning curve in the autonomous SOC](https://www.sentinelone.com/blog/the-new-analyst-learning-curve-training-and-retaining-talent-in-the-autonomous-soc/) · [Dark Reading: Your AI agent has a supervisor](https://www.darkreading.com/cybersecurity-operations/your-ai-agent-has-a-supervisor-are-they-qualified-)

Several pricing figures come from third-party aggregators and vendor marketing, and are flagged as such in §6.
