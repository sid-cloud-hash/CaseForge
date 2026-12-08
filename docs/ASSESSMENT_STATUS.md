# Assessment roadmap — implementation status

Tracks the roadmap in [PRODUCT_ASSESSMENT.md](PRODUCT_ASSESSMENT.md) (8 December 2026) against the code.
Update this file when an item changes state. "Done" means implemented and covered by automated tests; it does not mean practitioner-reviewed.

## P0 — Fundamental blockers

| Item | Status | Where |
|---|---|---|
| P0-1 Deploy to Cloudflare Pages | **Blocked on owner** (account + Git integration). `public/_headers` with CSP is ready. | `public/_headers` |
| P0-2 Local autosave, reset with confirmation | Done. Reload restores the attempt; reset and "delete all saved progress" confirm first. | `features/investigation/attempt.ts`, e2e "restores an in-progress case" |
| P0-3 Remove prefilled expert report | Done. Fields start empty; reference report is a collapsed comparison. | `ReportBuilder` |
| P0-4 Independent practitioner review of CF-001 | **Open — needs a qualified human reviewer.** | `docs/CASE_001_REVIEW.md` |
| P0-5 Case-package model, generic grader, derived metrics | Done. | `cases/types.ts`, `cases/grading.ts`, `App.tsx` |

## P1 — Essential product

| Item | Status | Where |
|---|---|---|
| P1-1 Evidence citation per claim, claim/evidence side by side | Done. | `ClaimReview`, `claims-workspace` |
| P1-2 Rubric v2 with citation partial credit | Done. | `cases/grading.ts` |
| P1-3 Timeline view | Done (chronological sort both ways, T+ offsets from first record). | `EvidenceExplorer` |
| P1-4 Deterministic report checks | Done. | `reportChecks.ts` |
| P1-5 Case library + more cases | Done in code: 4 cases (identity, email/endpoint, endpoint, AI-agent trace). All are drafts pending review. | `features/library`, `cases/case-00*` |
| P1-6 Usability test with 5–8 learners | **Open — needs participants.** | `docs/LEARNER_FEEDBACK_PROTOCOL.md` |

## P2 — Differentiation

| Item | Status |
|---|---|
| AI agent tool-trace case type | Done (CF-004). Extra labels (fabricated citation / overconfident) not added: needs content-standard change and review. |
| Attempt export/import as JSON | Done. Files are validated against the current case ID and version before use. |
| Print / save as PDF report | Done via print stylesheet; no library. |
| Per-case progress and score in the library | Done (local only). |
| Error boundary with recovery | Done. |
| Opt-in BYO/local-LLM report feedback | Not started. Requires a new ADR amending ADR-005. |
| AI-assisted case authoring pipeline | Not started. |
| 10+ reviewed cases | Not started (4 draft cases). |

## Still owner/human gated

Deployment (P0-1), practitioner review (P0-4), learner usability test (P1-6), any live-AI work (new ADR), payments, and the decision whether to keep the Windows installer.
