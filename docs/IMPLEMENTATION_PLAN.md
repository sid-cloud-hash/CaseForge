# CaseForge — Implementation Plan

**Status:** Approved execution plan, 30 October 2026.

## Sprint principles

- Build one complete high-quality investigation before expanding the catalogue.
- Use GitHub Copilot for implementation in a local feature worktree; use ChatGPT for architecture, acceptance criteria, independent review, and issue/PR feedback.
- Keep changes small enough to review.
- Do not exhaust Copilot Free usage on cosmetic rewrites. Stop at acceptance criteria and retain enough allowance for debugging.
- No production deployment, external spending, account creation, or product scope expansion without owner approval.

## Phase 0 — Decision and repository preparation
**Status:** Complete.
- Reviewed Copilot's architecture proposal.
- Accepted React + Vite + TypeScript.
- Simplified the proposed grader: client-side deterministic feedback for a public formative case; no backend or answer-secrecy claim.
- Selected static Cloudflare Pages Git integration as the target deployment route.
- Deferred Supabase, authentication, payments, analytics, and live AI.
- Added project/agent/security/quality documentation.
- Created issues for implementation sequencing.

## Phase 1 — Foundation
**Owner:** Copilot implementation agent; ChatGPT independently reviews.
**Deliverable:** React/Vite/TypeScript application scaffold in a feature branch and pull request.

Tasks:
1. Create the Vite React TypeScript app in the repository root.
2. Configure TypeScript strict mode, ESLint, Prettier, Vitest, React Testing Library, and user-event.
3. Configure Playwright for a small critical-path E2E suite in CI; do not make local browser installation mandatory for every edit.
4. Create global design tokens, typography, spacing, surface, border, and focus styles from the CaseForge design direction. Ensure light/dark contrast; no heavy UI kit.
5. Create accessible app layout/shell and responsive navigation.
6. Add a minimal landing/overview page with truthful feature and demo labels.
7. Add CI workflow for install, formatting, lint, typecheck, unit/component tests, and build.
8. Update README with exact commands and project structure.
9. Do not add Supabase, backend functions, auth, analytics, payment SDKs, or AI SDKs.

Acceptance:
- `npm ci` works on a clean checkout.
- `npm run format:check`, `npm run lint`, `npm run typecheck`, `npm run test`, and `npm run build` pass.
- PR CI is configured and reports status.
- Application loads at desktop/mobile viewports.
- No secrets or answer-key data are added by this foundation task.
- PR is open and not merged.

## Phase 2 — Case content model and case QA
**Deliverable:** A typed, validated synthetic Case 001 data package, separate from components.

Tasks:
1. Define case, evidence, claim, adjudication, rubric, and feedback types.
2. Author one identity/SaaS scenario with explicit event chronology and evidence gaps.
3. Keep each claim single-proposition and label it as supported, contradicted, or not established.
4. For each claim, record exact evidence IDs, rationale, limitations, alternatives, and reviewer notes.
5. Add integrity tests for unique IDs, valid references, valid timestamps, chronology, required synthetic notices, and scoring totals.
6. Mark the content as a draft pending independent SOC practitioner review.

Acceptance:
- Every expected answer can be independently derived from the cited evidence.
- No evidence gap is mislabelled as proof of absence.
- No reserved/documentation IP is assigned a real-world location or reputation.
- No claim asserts export completion/exfiltration without completion/egress evidence.
- Case schema and integrity tests pass.

## Phase 3 — Investigation learner flow
**Deliverable:** One end-to-end playable investigation.

Tasks:
1. Build case overview/instructions and learning objectives.
2. Build searchable/filterable evidence explorer with keyboard-operable record selection.
3. Build claim audit interface with accessible grouped choices.
4. Build deterministic score and feedback, with exact evidence citations and limitations.
5. Add progress/completion states and sensible retry/reset behaviour.
6. Make all states work on mobile and desktop.

Acceptance:
- Learner can finish the case from the overview without dead ends.
- Empty search, invalid/incomplete submissions, and reset states work.
- Feedback is consistent with answer key and tests.
- Keyboard-only use and screen-reader announcements are checked.
- No live AI is claimed or invoked.

## Phase 4 — Analyst report and export
**Deliverable:** Useful, portable investigation report.

Tasks:
1. Build report fields for disposition, confidence, findings, evidence IDs, next actions, and limitations.
2. Preview as text safely.
3. Export Markdown with UTF-8, stable safe filename, and synthetic training notice.
4. Ensure report prose is not uploaded or persisted.
5. Test special characters, long text, blank fields, Unicode, and unsafe filename inputs.

Acceptance:
- Export matches the learner's visible report.
- No HTML injection path exists.
- Report remains clearly labelled as synthetic learning material.

## Phase 5 — Product QA and expert review
**Deliverable:** Release candidate with evidence of quality.

Tasks:
1. Unit/component tests for search, evidence detail, claim state, grading, feedback, and report export.
2. E2E test for the complete learner path.
3. Accessibility automation and manual keyboard/zoom/reflow checks.
4. Verify browser console, responsive layout, performance, and built artifact.
5. Independent SOC practitioner reproduces all answer-key decisions and reviews the scenario.
6. Conduct usability tests with representative learners; record confusion and completion friction.
7. Fix material issues through separate PRs.

Acceptance:
- All automated checks pass.
- No known critical/high security or content-validity issue remains.
- Practitioner review is recorded before commercial release.
- Known limitations and out-of-scope functionality are transparent.

## Phase 6 — Static preview and launch readiness
**Deliverable:** Owner-approved static preview deployment.

Tasks:
1. Owner creates/authorizes Cloudflare account and GitHub repository access.
2. Connect `sid-cloud-hash/CaseForge` to Cloudflare Pages.
3. Configure build command `npm run build`, output `dist`, production branch `main`.
4. Verify pull-request preview deployments and production deployment controls.
5. Review domain ownership, privacy notice, product terms, accessibility, case review, and commercial claims.
6. Obtain explicit owner approval before public production launch.

Acceptance:
- Preview deployment maps to the exact reviewed commit.
- Production branch and preview behavior are correct.
- No payment collection or misleading availability claims.
- Public launch only after all reviews and approvals.

## Copilot handoff order

1. Complete Phase 1 from Issue #2.
2. ChatGPT reviews the PR before any merge.
3. Use Issue #3 for Phase 2 case data and content QA.
4. Use Issue #4 for Phase 3 and Phase 4 learner workflow.
5. Use Issue #5 for quality, accessibility, and security QA.

Do not combine all phases into one giant agent task. Use sequential, acceptance-gated pull requests.
