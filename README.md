# CaseForge

**Evidence-first SOC investigation practice.**

CaseForge is an educational platform that teaches learners to evaluate AI-generated incident triage claims against synthetic evidence, separate facts from assumptions, and produce defensible investigation reports.

> **Product status:** Early development. Product/architecture documentation is in place; the React application foundation is the next implementation task.

## MVP direction

The first release is one complete, high-quality synthetic SOC investigation:

1. Inspect a searchable evidence pack with stable IDs and UTC timestamps.
2. Evaluate triage claims as **supported**, **contradicted**, or **not established**.
3. Receive transparent, evidence-linked feedback.
4. Write and export a synthetic-labelled Markdown investigation report.

The MVP does not include accounts, cloud-saved progress, a backend, payments, analytics, a live AI provider, or real security telemetry.

## Approved technical direction

- **Frontend:** React + Vite + TypeScript (strict).
- **Hosting:** Static Cloudflare Pages using GitHub integration, with pull-request preview deployments.
- **Backend/persistence:** None in MVP. No Supabase, database, Worker, or server API.
- **Grading:** Deterministic client-side formative feedback. Expected answers are inspectable by design; this is not a secure exam.
- **Reports:** Generated and downloaded locally in the browser.
- **Testing:** TypeScript strict mode, format/lint, unit and component tests, a critical-path E2E test in CI, accessibility and security review before release.

## Repository map

- `AGENTS.md` — shared instructions for coding agents.
- `.github/copilot-instructions.md` — Copilot-specific rules.
- `docs/PRODUCT_BRIEF.md` — product purpose, audience, principles, and visual direction.
- `docs/MVP_SCOPE.md` — first-release scope and definition of done.
- `docs/ARCHITECTURE.md` — technical architecture and data boundaries.
- `docs/ARCHITECTURE_DECISIONS.md` — accepted decisions and deferred questions.
- `docs/CASE_CONTENT_STANDARD.md` — synthetic case and answer-key requirements.
- `docs/SECURITY_BASELINE.md` — security and privacy requirements.
- `docs/QUALITY_GATES.md` — engineering and release quality gates.
- `docs/IMPLEMENTATION_PLAN.md` — dependency-ordered milestones.
- `docs/COPILOT_SPRINT.md` — Copilot Free workflow.

## Development

The application scaffold is not yet present. Once the foundation pull request is reviewed and merged, follow the exact install, development, test, and build commands documented here.

## Working principles

- Work on feature branches and use pull requests; do not commit application changes directly to `main`.
- Read `AGENTS.md` and the relevant `docs/` before implementation.
- Use synthetic data only.
- Never claim a test passed unless it was actually run.
- Never expose secrets or put real incident data in the repository.
- Do not claim the client-side answer key is hidden or secure.
- No feature is complete until its behaviour, accessibility, security, and tests have been reviewed.
- Independent SOC practitioner review is required before commercial release.

## Product boundary

CaseForge is an independent educational practice product. It is not a live SOC, SIEM, threat-intelligence service, professional certification, employment guarantee, or substitute for supervised hands-on experience.
