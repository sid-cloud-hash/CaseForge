# CaseForge — ChatGPT + GitHub Copilot Development Loop

**Purpose:** A repeatable build–test–review–fix cycle with GitHub Copilot as implementation agent and ChatGPT as independent product/engineering reviewer.

**Repository:** `sid-cloud-hash/CaseForge`  
**Current checkpoint:** Phases 1 and 2 are merged. Phase 3–4 / Issue #4 is in open PR #10; Phase 5 / Issue #5 is gated on its review and merge.
**Rule:** One implementation issue, one active feature branch/worktree, and one pull request at a time.

## Roles

### Product owner
- Sets priorities and retains final approval for merges, production releases, paid services, and material product changes.
- Provides an active Copilot desktop session when local implementation is needed.
- Approves credentials, external spending, legal terms, and public launch.

### ChatGPT — architect and independent reviewer
- Maintains product requirements, architecture decisions, issues, acceptance criteria, and quality gates.
- Reviews actual PR diffs, changed files, comments, workflow runs, and test evidence.
- Challenges security, privacy, case correctness, accessibility, performance, and product claims.
- Posts bounded correction requests and rechecks the changed PR.
- Recommends merge readiness; does not claim to have run local commands unless actually executed.

### GitHub Copilot — implementation agent
- Works from one GitHub issue in a local worktree/feature branch.
- Reads repository instructions and approved architecture first.
- Plans, implements, runs local checks, and opens/updates a PR.
- Fixes review findings on the same branch and reports exact outcomes.
- Does not merge or deploy without explicit owner approval.

## The development loop

1. **Scope:** ChatGPT maintains one coherent issue with deliverable, dependencies, exclusions, and measurable acceptance criteria.
2. **Plan:** Copilot reads the latest `main`, `AGENTS.md`, `.github/copilot-instructions.md`, and relevant `docs/`. For multi-file work, it produces a plan before editing.
3. **Implement:** Copilot creates a fresh local worktree/branch from the latest `main` and changes only what the issue requires.
4. **Self-test:** Copilot runs actual formatting, lint, typecheck, unit/component, E2E (where relevant), and build scripts. It records outputs rather than merely claiming success.
5. **PR handoff:** Copilot opens/updates one PR and reports changed files, dependencies, tests, screenshots/preview if useful, and known limitations. It does not merge.
6. **Independent review:** ChatGPT fetches PR metadata, full changed-file list and patches/diff, discussion, workflow runs and job steps. Review is based on the actual diff, not only a summary.
7. **Findings:** Classify issues as:
   - **Blocker:** security/privacy defect, incorrect answer key, broken core path, failing CI/build, data-loss risk, scope violation, or material architecture defect.
   - **Required:** maintainability, accessibility, coverage, or workflow issue that should be fixed before merge.
   - **Suggestion:** non-blocking polish that can be scheduled later.
8. **Fix loop:** ChatGPT posts concrete requests with exact paths, desired behaviour, and verification steps. Copilot fixes the same PR branch; repeat steps 4–7.
9. **Merge gate:** Once the exact PR head has passing CI and no unresolved blockers/required findings, ChatGPT recommends merge. The owner retains final merge approval.
10. **Next issue:** After merge, verify the new `main` SHA and CI, update issue/roadmap status, then start the next dependent issue.

Do not review only a screenshot or verbal report when the real PR diff and CI evidence are available.

## Review checklist

### Scope and code
- Correct repository, issue, base commit, and branch.
- No unrelated refactor or unapproved scope expansion.
- Existing instructions and documentation preserved.
- Dependencies justified, pinned, and maintained.
- No dead controls or misleading placeholder actions.

### Product and accessibility
- Useful empty, loading, validation, error, success, reset, and retry states.
- Responsive at narrow/mobile and wide/desktop viewports.
- Keyboard operation, visible focus, semantic labels, and assistive-technology feedback.
- Contrast, zoom/reflow, and reduced-motion behaviour reviewed.

### Security and privacy
- No secrets, credentials, real customer telemetry, or personal logs committed.
- No unexpected network calls, analytics, tracking, cookies, AI calls, or persistence.
- User input rendered safely; exports use safe filenames and correctly encoded text.
- Learner notes, answers, scores, and reports remain local in the MVP.

### Case integrity
- Stable unique IDs, coherent UTC timestamps, fictional provenance, and limitations.
- Every claim tests one proposition and cites exact evidence IDs.
- Answer rationale is reproducible from the evidence.
- Missing telemetry is not treated as proof of absence.
- An export job starting is not presented as completed transfer or confirmed exfiltration without completion/egress evidence.
- Draft case content remains marked unreviewed until independent qualified SOC practitioner review.

### Test evidence
- CI passes on the exact PR head SHA.
- Test counts and skipped tests reported accurately.
- Build succeeds and E2E exercises the changed flow.
- Manual checks are recorded where automation is insufficient.
- Runtime/action/dependency warnings are assessed rather than ignored.

## Copilot Free quota discipline

- Spend credits on valuable, measurable work, not artificial code generation.
- Use one substantial Copilot session per issue; avoid parallel sessions that edit overlapping files.
- Put stable context in repository docs and issues; do not paste the entire product brief repeatedly.
- Use Plan mode once for substantial work, then implement the accepted plan.
- Prioritise the case data model and integrity tests, then learner flow, report export, and QA.
- Retain allowance for debugging. Do not enable paid overages; stop when included allowance is exhausted.
- Check the live usage display. Do not infer the exact remaining AI-credit balance from the plan label.

## Current issue queue

| Order | Issue | Deliverable | Dependency |
|---|---|---|---|
| Complete | #2 | React/Vite/TypeScript foundation and CI | Architecture |
| Complete | #3 | Synthetic Case 001 model, content, answer key, integrity tests | #2 merged |
| In review | #4 | Evidence explorer, claim audit, local feedback, report export | #2 and #3 reviewed |
| Blocked | #5 | Technical, accessibility, security, content, and usability QA | #4 reviewed and merged |

Do not mark #5 complete until #4 has met its review gate and merged. Practitioner review remains necessary before commercial release.

## Important tooling limitation

- The GitHub connector lets ChatGPT inspect and modify repository content, issues, PRs, and review comments. It does not expose a control to start or supervise a Copilot desktop agent session.
- Copilot desktop sessions run on the user's computer. They can pause for permission prompts, environment errors, quota exhaustion, network interruptions, or machine sleep.
- ChatGPT cannot keep the local desktop app running or continue this loop in the background after a response.
- The registered Desktop Commander device was reported offline at the latest check. Local desktop/terminal work requires the device to be online and authorised.
- GitHub Actions can run tests after a push/PR but does not replace Copilot's implementation agent or ChatGPT's independent review.
- Never claim unattended progress or future completion unless an automation was actually configured and its result is available.

## Checkpoint — 30 October 2026

- Phase 1 PR #6 is merged.
- Corrected CI uses `actions/checkout@v7`, `actions/setup-node@v7`, Node.js 24, and `ubuntu-26.04`.
- The follow-up CI run completed successfully.
- No production deployment is configured.
- Issue #3 is the next implementation task.
- The first case and its answer key still require independent SOC practitioner review before commercial release.

## Evidence-based product scorecard — 31 October 2026

Readiness is recorded as evidence and remaining work, not as arbitrary percentage scores.

| Area | Current evidence | Remaining work and verification | Readiness |
|---|---|---|---|
| Product completeness | One integrated synthetic investigation supports evidence review, claim feedback, and local report export. | Keep the single-case MVP boundary; consider further cases only after review and validated learner need. | Partial |
| Functional correctness | The current learner journey, incomplete submission, retry, reset, search/filter recovery, and export have automated coverage. | Conduct representative learner testing and record friction before calling the workflow release-ready. | Automated path verified |
| Architecture and maintainability | React, Vite, strict TypeScript, static build; no backend, accounts, analytics, or learner-data persistence. | Keep later PWA work behind QA and an architecture decision; do not add infrastructure prematurely. | Within approved MVP |
| UX and visual quality | Desktop journey and 320px reflow are browser-tested; light/dark accent and muted-text pairs have contrast regression checks. | Review with learners; test browser zoom and actual assistive technology. | Partially verified |
| Accessibility | Keyboard-only completion, focus progression, accessible control names, result announcements, and key contrast pairs are automated. | Screen-reader and zoom/reflow checks remain unperformed; do not claim WCAG conformance. | Partial |
| Security and privacy | Browser E2E observed no external requests, cookies, or local/session storage; production dependency audit found no vulnerabilities. | Resolve or explicitly accept the 12 moderate development-tool advisories through a separately reviewed dependency update. | Runtime clear; dev-tool follow-up |
| Training accuracy | Synthetic evidence chronology, cited answer-key records, uncertainty, and limitations were inspected; CF-001 remains labelled draft. | Obtain independent qualified SOC practitioner reproduction and review before commercial use. | Draft; external review pending |
| Offline and installation | The user-directed PWA is a future distribution target; no manifest or service worker exists. | After Phase 5, record the PWA architecture decision and verify install, offline startup, case access, updates, and exports. | Not implemented |
| Testing and release reliability | Clean install, formatting, lint, type-check, 19 unit/component tests, 6 Chromium E2E tests, and production build pass on the current code commit. | Require a green CI run on the final PR head; no production deployment is configured or authorized. | CI verified |
| Documentation and maintainability | README now describes the implemented case; this checkpoint records current gates and blockers. | Update status again after PR #10 review and Phase 5; keep practitioner and accessibility review limits explicit. | Current state recorded |

## Checkpoint — 31 October 2026

- Latest `origin/main` used as the PR base was `5e000e6da87cbf9588d9ce6e53a68a28ec7ab134`.
- PR #10 remains open and unmerged. Its QA iteration is on `feat/investigation-lab`; code commit `d995a74f7c93e7cb3f5ca484015a4b141b5061a7` passed [GitHub Actions run 41207330678](https://github.com/sid-cloud-hash/CaseForge/actions/runs/41207330678).
- The hosted run passed formatting, lint, type-check, 19 unit/component tests, 6 Chromium E2E tests, and production build. Bundle output: HTML 0.65 kB (0.38 kB gzip), CSS 32.20 kB (6.32 kB gzip), JavaScript 265.74 kB (81.03 kB gzip).
- QA improvements cover keyboard-only completion/export, empty and filtered evidence searches, retry/reset state, privacy checks, and full-flow layout at 320px. The shared light-theme muted-text token was darkened after measuring 3.27:1 on the canvas; the new tested pairs meet at least 4.90:1 on the checked light surfaces.
- `npm ci` and `npm audit --omit=dev` pass. Full `npm audit` reports 12 moderate findings in development tooling (including the ESLint/minimatch dependency chain), with no high or critical findings. `npm audit fix --dry-run` proposes a breaking downgrade to `typescript-eslint@8.14.0`; no automatic dependency change was applied.
- Issue #5 remains blocked by its stated dependency on review and merge of #4. The work above is preliminary QA of the open PR, not completion of the independent QA phase.
- No qualified practitioner or independent screen-reader review has occurred. CF-001 remains a draft. No PWA/offline installation has been implemented or verified, and no deployment was performed.
- **Next task:** product-owner review of PR #10. After it is reviewed and merged, complete Issue #5 in its own focused QA PR; then make a recorded architecture decision and plan PWA implementation.
