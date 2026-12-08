# CaseForge Product Transformation Roadmap

**Status:** Approved by the product owner on 2026-12-08, with decisions D1–D10 accepted as recommended (see [ARCHITECTURE_DECISIONS.md](ARCHITECTURE_DECISIONS.md#owner-decisions-2026-12-08)). Approval is of the plan only: an item is implemented only when its pull request is merged.
**Date:** 2026-12-08 · **Baseline:** `main` @ `febd6cb`
**Prepared by:** CTO, consolidating five independent read-only assessments: Product Strategist, Principal Architect, Cybersecurity Engineer, AI Engineer, QA/UX Engineer. Each assessment was cross-reviewed by the other specialists.

---

## Progress

As of 2026-12-08, on the integration branch (head `52e4b9e`). None of this is on `main` yet (`main` is still `febd6cb`); each item still needs a reviewed pull request.

- **Phase 0:** P0-1 and P0-3 to P0-9 are implemented and merged on the integration branch.
- **P0-2 is partly blocked.** `.github/dependabot.yml` (weekly npm, cargo and GitHub Actions updates) is merged. Pinning actions to commit SHAs is blocked: the session could not query other GitHub repositories to resolve the SHAs. Workflows still reference actions by version tag (for example `actions/checkout@v7`). Dependabot is the interim mitigation.
- **Phase 1:** P1-1 to P1-8 are implemented and merged on the integration branch. P1-8 hands CF-001 to the reviewer through the pending notes in [CASE_001_REVIEW.md](CASE_001_REVIEW.md#pending-reviewer-notes); the review itself (D6) has not happened.
- **Phase 2:** P2-1 to P2-6 are implemented and merged on the integration branch. P2-3 imports cases statically instead of using `load: () => import(...)`; see [ADR-010](ARCHITECTURE_DECISIONS.md#adr-010--static-case-registry-for-now).
- **Phase 3:** P3-1 to P3-4 are implemented and merged on the integration branch (radio-group decisions, evidence drawer with unscored learner citations, optional initial read with an AI-agreement count, hash step URLs with per-step titles). They still need human review. P3-6 (hint ladder) is on hold, because it needs new learner-facing text for frozen CF-001. P3-5 (Case 002) has a draft content design in [cases/CF-002-design.md](cases/CF-002-design.md); it awaits independent practitioner review before implementation.

The rest of this document is the roadmap as approved and is not rewritten to track progress.

---

## 1. Executive summary

1. **The core is sound. The edges are broken.** The code is strictly typed and clean. It has no unsafe rendering, no data leaving the device, and a minimal Tauri attack surface. Format, lint, typecheck, 59 unit tests, the build and 16 E2E tests all pass (E2E only with a browser-path workaround in this container). But **a learner who runs the case today hits four defects**:
   - Focus is lost after "Check my analysis", so the learner lands mid-feedback and never sees the score.
   - About 25 minutes of work is wiped silently by a reload, a navigation click or Reset.
   - The exported report puts the answer-key rationale next to the learner's label, even when the two contradict each other.
   - At 375px the evidence detail renders off-screen.

   Separately, **CI is red on `main`** because `npm audit` fails on dev-only advisories.

2. **The market has moved.** TryHackMe already ships an "AI in the Modern SOC" room in which learners check an AI case note against logs. Hack The Box sells enterprise scoring of how well operators judge AI output. "Doubt the AI" is no longer a gap anyone can own. What CaseForge can still defend:
   - **calibration**: accepting correct AI claims as well as rejecting wrong ones
   - **"not established"** graded as its own outcome
   - a published content standard with an open answer key that explains its reasoning
   - no account and no learner data leaving the device
3. **The app is built for exactly one case.** The UI references `case001` about 30 times. The grader is case-specific. The answer key sits in the same object as the learner-facing data, which breaks the repo's own `CASE_CONTENT_STANDARD.md:9`. A small refactor fixes all of this, and it is also the only route to protected paid content later.
4. **AI belongs in content and authoring, not at runtime.** Scoring stays deterministic. AI failure modes are encoded as reviewed, prewritten claims. Live model features are research only for now.

---

## 2. Owner decisions

All ten decisions below were approved on 2026-12-08 as recommended. D8 was approved as worded.

| #   | Decision                                                                                                                        | Recommendation                                                                                                                                                                                                                                   | Why it's yours                            |
| --- | ------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------- |
| D1  | What the exported report shows: answer-key rationale, or only the learner's own work                                            | **Now:** keep the key, but label it "Answer key (exercise)" and show expected vs. yours. **Later:** capture the learner's own citations                                                                                                          | Changes the product artifact (QA-2, AI-5) |
| D2  | Report fields: prefilled text or blank prompts                                                                                  | **Neutral placeholder prompts.** The prefilled limitations and disposition give away the case's conclusions                                                                                                                                      | Learning design                           |
| D3  | Hash-based step URLs (`#/cases/CF-001/evidence`) so browser Back stays inside the app. Step id only, never answers              | **Approve, after the refactor.** Needs an ADR-001 amendment                                                                                                                                                                                      | ADR change                                |
| D4  | Tauri/Windows wrapper                                                                                                           | **Keep for now, path-filter its CI.** Ask about offline/install needs in instructor interviews. If nobody needs it by end of Q1 2027, defer it. Note that the current installer still downloads WebView2, so it does not work in air-gapped labs | ADR-008 was your own direction            |
| D5  | Freeze CF-001 claims until independent practitioner review. New AI failure modes go into Case 002 and later                     | **Approve.** Every claim added restarts the review, and the review gates any release                                                                                                                                                             | Content strategy                          |
| D6  | Commission the independent SOC practitioner review of CF-001                                                                    | **Approve and find a reviewer.** It blocks the "human-reviewed" claim and any commercial step                                                                                                                                                    | May cost money (AGENTS.md rule 6)         |
| D7  | Turn on GitHub secret scanning with push protection; add Dependabot                                                             | **Approve**                                                                                                                                                                                                                                      | Repository setting                        |
| D8  | Positioning wording: "Calibrate your judgement against AI triage: accept what the evidence supports, challenge what it doesn't" | **Approve or redraft**                                                                                                                                                                                                                           | Brand                                     |
| D9  | Live/on-device AI (Chrome Prompt API, WebLLM)                                                                                   | **Research only. Not on the two-quarter roadmap.** Excludes mobile, WebLLM breaks "no remote calls", needs ADR-005 change                                                                                                                        | ADR change                                |
| D10 | Paid packs, B2B drills                                                                                                          | **Hypotheses to validate in interviews, not things to build.** No payments or backend (ADR-002/004)                                                                                                                                              | Commercial                                |

---

## 3. Prioritised roadmap

Effort: S ≤ 1 day, M ≤ 1 week, L > 1 week. Item IDs refer to the specialist findings (AR, SEC, QA, AI, PS).

### Phase 0: Stabilise (week 1, parallel, low risk)

| ID   | Item                                                                                                                                                                                                                                                  | Source              | Effort |
| ---- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------- | ------ |
| P0-1 | Fix the red gate. Raise the `minimatch` override to the first patched 11.x and override `cross-spawn` to a patched version. **No `npm audit fix --force`.** Neither advisory is reachable here, but the gate stays meaningful                         | QA §1, SEC C1       | S      |
| P0-2 | Pin all GitHub Actions to commit SHAs. Add `.github/dependabot.yml` for npm, cargo and actions                                                                                                                                                        | SEC-2, SEC-3        | S      |
| P0-3 | Windows workflow: path-filter it (`src-tauri/**`, `package*.json`, the workflow itself), add `workflow_dispatch`, upload the installer only on `push: main` with the SHA in the artifact name, take the version from `package.json`                   | AR-9/10, R7, SEC-4  | S      |
| P0-4 | `cargo audit`, pinned, as a native Linux CI step on src-tauri changes plus a **weekly schedule**. Rust leaves the default Linux path otherwise                                                                                                        | SEC-3, AR R7/C3     | S      |
| P0-5 | `public/_headers` with CSP and security headers. Ship as **Report-Only** first, verify against the built `dist`, then enforce. Add a launch checklist item: Cloudflare Web Analytics OFF                                                              | SEC-1, SEC-8        | S      |
| P0-6 | Correct docs drift: "4 claims / 81 combinations" becomes 5 claims / 243 (ADR-006, ARCHITECTURE.md:21); refresh the stale QA_REPORT and QUALITY_BASELINE; archive COPILOT_SPRINT.md; merge the two DEVELOPMENT_LOOP docs; fix the ARCHITECTURE.md tree | AR-12/13, QA-14     | S      |
| P0-7 | Positioning: rewrite the README lede and the `index.html` meta description around calibration against AI triage (after D8)                                                                                                                            | PS-1                | S      |
| P0-8 | **Regression safety net, written before any UI change:** E2E for focus and scroll after every step change; a wrong-answer journey; assertions on exported report content; tag the privacy test `@privacy` instead of matching it by name              | QA §4, QA C3, AR-11 | M      |
| P0-9 | Run E2E against `vite preview` of the built `dist`. Strengthen the privacy journey: no non-GET requests, storage/cookies/IndexedDB empty                                                                                                              | SEC-7, QA C4        | S      |

### Phase 1: Fix the learner journey (weeks 2–3, serial PRs on `Investigation.tsx`)

| ID   | Item                                                                                                                                                                                         | Source              | Effort |
| ---- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------- | ------ |
| P1-1 | Feedback heading gets `tabIndex={-1}`; scroll to the step top on every step change                                                                                                           | QA-1 (verified)     | S      |
| P1-2 | Confirm before discarding work (Overview, brand, Reset, Try again); `beforeunload` while work exists. Neither persists anything                                                              | QA-3, AR C1, SEC C2 | S      |
| P1-3 | Stepper tracks the furthest step reached, so going back no longer disables later steps                                                                                                       | QA-8                | S      |
| P1-4 | Export: apply D1(a) labelling; apply D2 placeholders; soft warning when findings are empty                                                                                                   | QA-2, QA-7, AR C4   | S      |
| P1-5 | Short live-region status instead of announcing the whole article; a "Decisions changed: resubmit" hint                                                                                       | QA-5, QA-9          | S      |
| P1-6 | CSS: solid focus outline on inputs; touch targets of at least 24px                                                                                                                           | QA-11, QA-12        | S      |
| P1-7 | Strip bidi and zero-width control characters in `escapeMarkdown`; optionally defang URLs                                                                                                     | SEC-6               | S      |
| P1-8 | Hand CF-001 to the practitioner reviewer with a reviewer note on the ungraded "password spraying" overclaim (`src/cases/case-001/case.ts:30` at `febd6cb`; the original draft said line 154) | AI C2, D6           | S      |

**Exit gate:** all checks green, plus 1–2 internal pilot sessions.

### Phase 2: Multi-case foundation (weeks 3–5, pure moves, no behaviour change)

| ID   | Item                                                                                                                                                                                                                                                                                                                                                                             | Source                     | Effort |
| ---- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------- | ------ |
| P2-1 | Split each case into `case.ts` (learner-facing) and `answer-key.ts`. One generic pure `grade()` in `src/lib/grading/`. Derived scoring values are computed, not stored                                                                                                                                                                                                           | AR R1                      | S      |
| P2-2 | Extend `CasePackage` with: a `review` block (reviewers, dates, change history); `acceptableAlternatives`; a status union (draft / reviewed / released); `failureMode` per claim                                                                                                                                                                                                  | AR R4, AI-2                | S      |
| P2-3 | `src/cases/index.ts` registry using `load: () => import(...)`. Landing-page metrics come from the registry                                                                                                                                                                                                                                                                       | AR R3, R6                  | S      |
| P2-4 | **Case linter** as parameterised Vitest checks, run for every case. Checks: ID patterns, UTC ordering, every reference resolves, every evidence ID used in prose exists, RFC 5737/2606 addresses only, no "live AI" wording on simulated text, every triage-summary sentence maps to a claim, a claim-balance rule (target ≥ ~40% supported; the reviewer sets the final figure) | AR R2, AI-1, SEC-13, AI C1 | M      |
| P2-5 | Decompose `Investigation.tsx`: it takes `casePackage` as a prop; the existing step components and CSS move into their own files; report helpers move to `src/lib/report/` with unit tests; grade once. **Move code, don't redesign it.** The P0-8 tests prove behaviour is unchanged                                                                                             | AR R5, AR-7/8              | M      |
| P2-6 | Generic per-case E2E journey covering complete, wrong-answer, keyboard-only and 320px. Golden-file snapshots of the exported Markdown                                                                                                                                                                                                                                            | QA §4                      | M      |

### Phase 3: Calibration product (weeks 5–10)

| ID   | Item                                                                                                                                                                                                                                                                                                                                  | Source              | Effort |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------- | ------ |
| P3-1 | Per-claim evidence drawer (full-screen sheet on mobile, focus trapped and returned) with **learner citation selection**. Formative, **unscored** feedback: "you cited X; the key also uses Y; Z doesn't exist". The export shows the learner's citations under "Your evidence", kept separate from the labelled answer-key block (D1) | QA-4/6, AI-5, QA C2 | M–L    |
| P3-2 | "Your initial read" optional textarea before the triage summary is revealed (commit-first). An override/agreement summary derived from existing decisions. No new screen, and no "view N records" gate                                                                                                                                | PS-3, QA C1         | S–M    |
| P3-3 | Hash step URLs plus a per-step document title (after D3 and the ADR-001 amendment)                                                                                                                                                                                                                                                    | AR R10, QA-3/13     | M      |
| P3-4 | Decisions as a radio group instead of `aria-pressed` toggles. Update the E2E helpers                                                                                                                                                                                                                                                  | QA-10               | S      |
| P3-5 | **Case 002**, authored through the linter. A different failure mode from CF-001 (e.g. hallucinated IOC or timeline reorder), with **at least 2 correct AI claims**. Practitioner review before release                                                                                                                                | PS-2, AI-3, AI C1   | L      |
| P3-6 | Hint ladder keyed to failure mode, available only after submission or clearly recorded when used                                                                                                                                                                                                                                      | AI-6                | S      |

### Phase 4: Validate (runs alongside Phase 3; no build)

- 5–8 moderated learner sessions and 3–5 instructor interviews under `LEARNER_FEEDBACK_PROTOCOL.md`. Include questions on offline/installer needs (D4), purchase intent and price ($10–25 per pack is an unvalidated hypothesis), and the instructor kit.
- Pilot the instructor kit with 2–3 educators. **Decision needed:** content licence.
- Optional notify-me list on an off-app third-party form. **Decision needed:** privacy implications.

### Deferred or research only (explicitly not on the two-quarter roadmap)

- **Gated on a new ADR-009:** AI-7/AI-8 offline LLM-assisted case drafting and answer-key red-teaming. Authoring side only, human review required, eval harness.
- **Research only:** AI-9, the on-device live-model "audit a live model" mode.
- **Gated on the ADR-002 trigger (backend):** paid packs (PS-6), B2B team drills (PS-7), instructor AI rubric assist (AI-10), protected answer keys. Security gates 1–5 in the security report apply first.
- **Paused:** PS-8, "export as portfolio artifact", until P3-1 lands. Lowest value, and it risks a job-readiness claim.
- **Do not do:** router library, zod for repo-authored cases, CMS or JSON content pipeline, global state library, any persistence beyond what the learner exports, new features in `quality-report.mjs` (maintenance only).

---

## 4. Dependencies

```
P0-1..P0-7 (independent, parallel)
P0-8 safety net ──► P1-* (serial on Investigation.tsx) ──► P2-5 refactor ──► P3-1, P3-3, P3-4
P0-9 ─────────────► P2-6
P2-1 ──► P2-2 ──► P2-3, P2-4 ──► P3-5 Case 002
D1/D2 ──► P1-4        D3 ──► P3-3       D6 ──► P1-8, any "human-reviewed" claim
P1 exit gate (pilots) ──► Phase 4 external sessions
```

## 5. Conflicts resolved in cross-review

| Conflict                                                                             | Resolution                                                                                                                                                    |
| ------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AI-3 (add 4 claims to CF-001) vs. PS (finish the CF-001 review)                      | Freeze CF-001. New failure modes go to Case 002 and later. All specialists agreed                                                                             |
| Hash routing deferred to case #2 (AR) vs. Back leaving the app (QA)                  | Confirm dialog and `beforeunload` now. Hash step URLs after the refactor, under an ADR-001 amendment. Step id only in the URL                                 |
| Freeze `quality-report.mjs` (AR) vs. add `cargo audit` to it (SEC)                   | Native CI step plus weekly schedule. Version bumps to the script are maintenance, not new features                                                            |
| Delete Tauri (AR D2) vs. offline/no-account as an edge (PS)                          | Path-filter now; interview evidence decides by end of Q1. The web app already delivers "no account / nothing leaves device"                                   |
| Score learner citations (AI-5) vs. "scoring must be explained"                       | Feedback only until accepted-alternative citations and a written rubric exist (the key lists minimal sets; e.g. EVT-1042/1043 are also defensible for CLM-04) |
| PS-3 commit-first vs. the mobile flow is already long                                | One optional textarea; overrides derived from existing decisions; no gate                                                                                     |
| Persistence for lost work                                                            | Ranked: confirm (a), then `beforeunload` (b), then learner-held export/import file (c). sessionStorage (d) is rejected without an ADR                         |
| AI-9 live model vs. AGENTS.md no-remote-calls rule and the mobile definition of done | Research only                                                                                                                                                 |

## 6. Known risks and unverified items

- Competitor facts come from **search-result summaries**. Direct page fetches were blocked by the network. Verify before any public comparison.
- Gartner figures come from secondary coverage only. Do not quote them in marketing.
- The CSP has not been tested against a real `dist` build, hence Report-Only first.
- `beforeunload` behaviour inside the WebView2 (Tauri) window is untested.
- No screen-reader, Firefox, WebKit or real-device testing yet. No WCAG conformance is claimed.
- E2E in this container needs an `executablePath` workaround: Playwright 1.64.1 expects browser build 1248, but 1243 is cached. CI downloads the right build.
- The ~40% supported-claim balance floor is a judgement call; the case reviewer sets the final number.

## 7. Implementation organisation (after approval)

| Workstream                               | Isolation                                       | Owns (exclusive write)                                                                             | Phase items                | Runs                                                 |
| ---------------------------------------- | ----------------------------------------------- | -------------------------------------------------------------------------------------------------- | -------------------------- | ---------------------------------------------------- |
| **WS-A Platform & supply chain**         | worktree `ws-a-platform`                        | `.github/**`, `package.json`/lock (overrides only), `public/_headers`, `src-tauri/tauri.conf.json` | P0-1..P0-5                 | Parallel                                             |
| **WS-B Docs & positioning**              | worktree `ws-b-docs`                            | `docs/**`, `README.md`, `index.html` meta                                                          | P0-6, P0-7, ADR amendments | Parallel                                             |
| **WS-C Learner journey**                 | worktree `ws-c-journey`                         | `src/features/**`, `src/App.tsx`, `tests/e2e/**`, `playwright.config.ts`                           | P0-8, P0-9, P1-*           | Serial PRs; then that file is **frozen**             |
| **WS-D Case architecture**               | worktree `ws-d-cases`, starts after WS-C merges | `src/cases/**`, `src/lib/**`, then `src/features/**`                                               | P2-*                       | Serial                                               |
| **WS-E Calibration features & Case 002** | after WS-D                                      | per item                                                                                           | P3-*                       | Serial on shared files; Case 002 content in parallel |

**CTO responsibilities:**

- Review every PR against this roadmap and the ADRs.
- Integrate into one branch in dependency order.
- Run the full gate (format, lint, typecheck, unit, build, E2E on `dist`, audit) after every merge.
- Keep architectural consistency: no workstream writes outside its owned paths.

**No PR is merged and nothing is deployed without your approval.**
