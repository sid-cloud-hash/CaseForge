# CaseForge

**Evidence-first SOC investigation practice.**

CaseForge is an educational platform that teaches learners to evaluate AI-generated incident triage claims against synthetic evidence, separate facts from assumptions, and produce defensible investigation reports.

> **Product status:** Early development. The repository currently contains product, architecture, security, and agent-working documentation. The application foundation has not yet been scaffolded.

## MVP direction

The first release is one complete, high-quality synthetic SOC investigation:

1. Inspect a searchable evidence pack with stable IDs and UTC timestamps.
2. Evaluate triage claims as **supported**, **contradicted**, or **not established**.
3. Receive transparent, evidence-linked feedback.
4. Write and export a synthetic-labelled Markdown investigation report.

The MVP does not include accounts, cloud-saved progress, payments, analytics, a live AI provider, or real security telemetry.

## Approved technical direction

- **Frontend:** React + Vite + TypeScript.
- **Backend boundary:** One narrow Cloudflare Pages Function for deterministic claim grading.
- **Hosting:** Cloudflare Pages using GitHub integration, with pull-request preview deployments.
- **Persistence:** None for MVP. No Supabase/database required.
- **Reports:** Generated and downloaded locally in the browser.
- **Testing:** TypeScript strict mode, lint/format, unit and component tests, Worker tests, end-to-end and accessibility checks before release.

The answer key is kept outside browser-delivered assets. A public no-account grading endpoint can still be queried repeatedly; this is a learning exercise, not a secure examination. Do not sell high-stakes or instructor-only answer keys on this model.

## Repository map

- `AGENTS.md` — shared instructions for coding agents.
- `.github/copilot-instructions.md` — Copilot-specific rules.
- `docs/PRODUCT_BRIEF.md` — product purpose, audience, and principles.
- `docs/MVP_SCOPE.md` — first-release scope and definition of done.
- `docs/ARCHITECTURE.md` — technical architecture and data boundaries.
- `docs/ARCHITECTURE_DECISIONS.md` — accepted decisions and deferred questions.
- `docs/CASE_CONTENT_STANDARD.md` — synthetic case and answer-key requirements.
- `docs/SECURITY_BASELINE.md` — security and privacy requirements.
- `docs/QUALITY_GATES.md` — engineering and release quality gates.
- `docs/IMPLEMENTATION_PLAN.md` — dependency-ordered milestones.
- `docs/COPILOT_SPRINT.md` — Copilot Free workflow.

## Development

The application scaffold is not yet present. Once the foundation pull request is merged, follow the exact install, development, test, and build commands added to this README.

## Working principles

- Work on feature branches and use pull requests; do not commit application changes directly to `main`.
- Read `AGENTS.md` and the relevant `docs/` before implementation.
- Use synthetic data only.
- Never claim a test passed unless it was actually run.
- Never expose secrets or put private answer keys in the frontend bundle.
- No feature is complete until its behaviour, accessibility, security, and tests have been reviewed.
- Independent SOC practitioner review is required before commercial release.

## Product boundary

CaseForge is an independent educational practice product. It is not a live SOC, SIEM, threat-intelligence service, professional certification, employment guarantee, or substitute for supervised hands-on experience.
