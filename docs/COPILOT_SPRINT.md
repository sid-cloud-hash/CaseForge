# CaseForge — Copilot Free Sprint

**Purpose:** Use Copilot Free on high-value, independently reviewable implementation. Do not generate code merely to consume credits.

## Plan and usage constraints
- The owner reports Copilot Free using the GitHub Copilot desktop app.
- Free includes a separate limited AI-credit allowance for chat/agent interactions. Check the account's live usage view; do not assume paid-plan quantities.
- Use the model option actually shown by the app (often Auto on Free).
- The owner expects the monthly reset on 1 November 2026. The allowance resets at 00:00 UTC (05:30 IST) on that date.
- Do not enable paid overages or incur additional charges. If included usage runs out, stop and resume after reset.
- Use local repository sessions and a new worktree. Do not assume cloud-agent availability on Free.
- Follow docs/DEVELOPMENT_LOOP.md for the full Copilot ↔ ChatGPT review/fix protocol.

## Current status
- Sprint 0 / Issue #1: complete.
- Phase 1 / Issue #2: merged as PR #6. Updated CI uses actions/checkout@v7, actions/setup-node@v7, Node 24, and ubuntu-26.04; follow-up workflow completed successfully.
- Current main has the React + Vite + TypeScript foundation.
- Next: Issue #3 — synthetic Case 001 content model and integrity tests.
- No practice investigation is implemented yet; no production deployment.

## Recommended app setup
1. Sign in to Copilot desktop using the GitHub account that can access sid-cloud-hash/CaseForge.
2. Open the private CaseForge repository.
3. Start one local session in a fresh worktree based on the latest main.
4. Use Plan mode for a substantial multi-file issue; keep permissions on Ask/Assisted.
5. Keep one implementation issue per session and one active worktree.
6. Open/update a PR for review; do not merge it yourself.

## Next session — Issue #3: Case 001 model and content

Read:
- AGENTS.md
- .github/copilot-instructions.md
- docs/ARCHITECTURE.md
- docs/CASE_CONTENT_STANDARD.md
- docs/MVP_SCOPE.md
- docs/SECURITY_BASELINE.md
- docs/QUALITY_GATES.md

Tasks:
- Define typed case, evidence, claim, expected-label, rationale, rubric, and feedback structures.
- Draft one versioned identity/SaaS synthetic case.
- Validate stable IDs, UTC timestamps, chronology, evidence references, and scoring totals.
- Keep each claim single-proposition and answerable as supported, contradicted, or not established.
- Distinguish an export job starting from a completed export or confirmed exfiltration.
- Include limitations, alternative explanations, provenance, and a technical-review checklist.
- Add integrity tests and mark content as draft pending independent SOC practitioner review.

Constraints:
- No real logs, credentials, personal data, malware, or proprietary case material.
- No backend, auth, payment, analytics, live AI, or user data persistence.
- Do not build the learner UI yet; that is Issue #4.
- Do not claim certification, job readiness, or expert validation.

Acceptance:
- Every answer is independently reproducible from exact evidence IDs.
- Case IDs and references are unique and valid.
- Timestamps and chronology are coherent and explicitly UTC.
- Evidence gaps are not treated as proof of absence.
- Test suite passes.
- PR is open, with exact test results and known limitations; do not merge.

## Credit discipline
- Use one high-quality plan, then implement the issue.
- Read repository docs rather than pasting repeated context.
- Use inline completions only for targeted edits.
- Keep allowance for debugging; do not regenerate the app for cosmetic preference.
- Stop when acceptance criteria pass. Do not spend paid credits.

## Standard loop
Issue scope → Copilot plan → Copilot implementation in isolated branch → local tests → PR → ChatGPT diff/CI review → specific fix comments → Copilot fixes same PR → CI rerun → ChatGPT re-review → product-owner merge decision → next issue.

See docs/DEVELOPMENT_LOOP.md for roles, gates, review checklist, and automation limits.
