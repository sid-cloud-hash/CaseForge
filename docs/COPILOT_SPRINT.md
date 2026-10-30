# CaseForge — Copilot Free Sprint

**Purpose:** Use Copilot Free on high-value, independently reviewable implementation. Do not generate code merely to consume credits.

## Plan and usage constraints
- The owner reports Copilot Free, 100% of the current allowance remaining, using the GitHub Copilot desktop app.
- Free includes a separate limited AI-credit allowance for chat/agent interactions. Its exact numerical credit balance must be checked in the user's own usage view; do not assume paid-plan quantities.
- Model selection may be limited to Auto. Use the model selection actually shown by the app.
- The owner expects the monthly reset on 1 November 2026. The current allowance resets at 00:00 UTC (05:30 IST) on that date.
- Do not enable paid overages or incur additional charges. If included usage runs out, stop and resume after reset.
- Use local repository sessions and a new worktree. Do not assume cloud agent availability on Free.

## Current status
- Sprint 0 architecture analysis is complete in GitHub issue #1.
- Read docs/ARCHITECTURE.md and docs/IMPLEMENTATION_PLAN.md; the accepted choice is React + Vite + TypeScript, static Cloudflare Pages, local client-side grading, and no backend for MVP.
- Start implementation from GitHub issue #2.

## Recommended app setup
1. Sign in to the Copilot desktop app using the GitHub account that can access sid-cloud-hash/CaseForge.
2. Open/add the private CaseForge repository.
3. Start a local session in a **new worktree** based on main.
4. Select Plan mode and the model option available on Free (typically Auto).
5. Keep tool permissions on Ask/Assisted. Do not grant unrestricted approval for shell or destructive commands.
6. Review the plan before switching to implementation.
7. Keep one major task per session; do not run overlapping sessions against the same files.

## Session 1 — Application foundation (Issue #2)
- Read AGENTS.md, .github/copilot-instructions.md, docs/ARCHITECTURE.md, docs/IMPLEMENTATION_PLAN.md, docs/MVP_SCOPE.md, and docs/QUALITY_GATES.md.
- Create React + Vite + TypeScript in the repository root.
- Configure strict type checking, formatting/lint, Vitest/component tests, and one critical-path Playwright E2E suite in CI.
- Build the accessible responsive app shell and design-token foundation.
- Add GitHub Actions CI.
- Update README with exact commands.
- Do not add any backend, Supabase, database, authentication, analytics, payment, or AI provider.
- Run checks and open a PR; do not merge.

## Session 2 — Case model and content validation (Issue #3)
- Define typed case/evidence/claim/answer/rubric structures.
- Draft the identity/SaaS synthetic case.
- Add integrity tests for IDs, timestamps, chronology, evidence references, and scoring.
- Mark the content as draft until reviewed by a qualified SOC practitioner.

## Session 3 — Learner investigation and report (Issue #4)
- Implement evidence exploration, claim adjudication, transparent local grading, evidence-linked feedback, and report export.
- Add unit/component tests and a complete critical-path test.
- Ensure local-only processing and no false claim of protected answer secrecy.

## Session 4 — Quality and release candidate (Issue #5)
- Run accessibility, responsive, security, content-validity, and browser checks.
- Obtain independent SOC practitioner review.
- Prepare a static Pages preview only after implementation and owner setup.
- Do not publish the production service without explicit owner approval.

## Credit discipline
- Use one high-quality Plan-mode prompt per issue, then implement the accepted plan.
- Read repository instructions instead of repeatedly pasting context.
- Use agent sessions for cohesive multi-file work; use inline completions for small edits.
- Monitor usage after each major session.
- Do not regenerate the entire app for cosmetic preference.
- Stop when the issue acceptance criteria pass; retain allowance for fixing real defects.

## First implementation prompt
Work on GitHub issue #2. Read AGENTS.md, .github/copilot-instructions.md, docs/ARCHITECTURE.md, docs/IMPLEMENTATION_PLAN.md, docs/MVP_SCOPE.md, and docs/QUALITY_GATES.md.

Use Plan mode first. Implement only Phase 1 — Foundation from docs/IMPLEMENTATION_PLAN.md:
- React + Vite + TypeScript strict setup in the repository root.
- ESLint, Prettier, Vitest, React Testing Library, user-event, and a small Playwright critical-path test configured for CI.
- Accessible responsive application shell and design-token foundation.
- GitHub Actions CI for install, format, lint, typecheck, tests, and build.
- README setup/development/test documentation.

Constraints:
- Work in a new local worktree/feature branch based on main.
- No backend, Worker, Supabase, database, auth, analytics, payment processor, or live AI.
- No user data persistence or network calls in the app.
- Keep dependencies and bundle small; do not add a heavy UI kit.
- Run actual checks and report output.
- Create a pull request; do not merge it.
- Do not alter the accepted architecture or expand scope.
