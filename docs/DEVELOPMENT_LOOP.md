# CaseForge — ChatGPT + GitHub Copilot Development Loop

**Purpose:** A repeatable build–test–review–fix cycle with GitHub Copilot as implementation agent and ChatGPT as independent product/engineering reviewer.

**Repository:** `sid-cloud-hash/CaseForge`  
**Current checkpoint:** Phases 1–5 (Issues #2–#5) are merged. Phase 6 Windows installer work is in progress under Issue #12; Issue #13 remains gated on a reviewed working desktop build and artifact.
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

| Order       | Issue | Deliverable                                                     | Dependency                         |
| ----------- | ----- | --------------------------------------------------------------- | ---------------------------------- |
| Complete    | #2    | React/Vite/TypeScript foundation and CI                         | Architecture                       |
| Complete    | #3    | Synthetic Case 001 model, content, answer key, integrity tests  | #2 merged                          |
| Complete    | #4    | Evidence explorer, claim audit, local feedback, report export   | #2 and #3 reviewed                 |
| Complete    | #5    | Technical, accessibility, security, content, and usability QA   | #4 reviewed and merged             |
| In progress | #12   | Windows x64 Tauri application and NSIS installer artifact       | #11 reviewed and merged            |
| Blocked     | #13   | Continuous Case Investigation Engine                            | Working #12 desktop build/artifact |

Practitioner review remains necessary before commercial release. Do not start dependent Issue #13 until the Issue #12 desktop build and artifact are working, reviewed, and merged.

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

| Area                              | Current evidence                                                                                                                                                                       | Remaining work and verification                                                                                                                                                                          | Readiness                                    |
| --------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------- |
| Product completeness              | One integrated synthetic investigation supports evidence review, claim feedback, and local report export.                                                                              | Keep the single-case MVP boundary; consider further cases only after review and validated learner need.                                                                                                  | Partial                                      |
| Functional correctness            | The current learner journey, incomplete submission, retry, reset, search/filter recovery, and export have automated coverage.                                                          | Conduct representative learner testing and record friction before calling the workflow release-ready.                                                                                                    | Automated path verified                      |
| Architecture and maintainability  | React, Vite, strict TypeScript, static build; no backend, accounts, analytics, or learner-data persistence.                                                                            | Keep the owner-directed Windows desktop target behind the Phase 5 review gate; do not add infrastructure prematurely.                                                                                    | Within approved MVP                          |
| UX and visual quality             | Desktop, mobile, and dark-theme overviews were visually reviewed; full-flow 640px/320px reflow and light/dark contrast have automated checks.                                          | Review with representative learners and test real browser zoom.                                                                                                                                          | Partially verified                           |
| Accessibility                     | Keyboard-only completion, focus progression, accessible control names, result announcements, reduced motion, zoom-equivalent reflow, and key contrast pairs are automated.             | Screen-reader testing remains unperformed; do not claim WCAG conformance.                                                                                                                                | Partial                                      |
| Security and privacy              | Browser E2E observed no external requests, cookies, or local/session storage; full and production dependency audits report no vulnerabilities after the minimatch security override.   | Preserve these checks and review every future dependency override/update.                                                                                                                                | Automated checks clear; human review pending |
| Training accuracy                 | Synthetic evidence chronology, cited answer-key records, uncertainty, and limitations were inspected; CF-001 remains labelled draft.                                                   | Obtain independent qualified SOC practitioner reproduction and review before commercial use.                                                                                                             | Draft; external review pending               |
| Offline and installation          | Tauri 2 is configured to wrap the existing frontend; the Windows workflow is configured to build an unsigned x64 NSIS artifact and smoke-test silent installation and process startup. | Owner should inspect the artifact, verify the rendered UI and exercise the learner flow and report export without network access after installation. WebView2 may require network access during install. | Pending Windows CI and offline UI review     |
| Testing and release reliability   | Clean install, formatting, lint, type-check, 19 unit/component tests, 8 Chromium E2E tests, production build, and npm audits pass locally.                                             | Require a green CI run on the final PR head; no production deployment is configured or authorized.                                                                                                       | Local checks verified                        |
| Documentation and maintainability | README describes the implemented case; this checkpoint and the QA report record current gates and blockers.                                                                            | Update status after Phase 5 review; keep practitioner and accessibility review limits explicit.                                                                                                          | Current state recorded                       |

## Checkpoint — 31 October 2026

- Phase 5 QA changes and the findings report were merged in PR #11 at `7bb2fa19d54b8b55f872e866ccb1483d592ceafb`; the main-branch CI run [41220135580](https://github.com/sid-cloud-hash/CaseForge/actions/runs/41220135580) succeeded.
- This iteration hardens learner-authored Markdown against block-structure injection, adds a regression case for headings/lists/rules/indented code, and adds automated reduced-motion and 200%-zoom-equivalent coverage. The existing 320px full-flow check represents a 400%-zoom-equivalent viewport from a 1280px CSS viewport.
- The previous `minimatch` advisory affected one development dependency through 12 npm audit records. The project now pins the transitive dependency to patched `11.0.1`; its supported Node range and ESM/CommonJS entry points match installed `10.2.6`. Full and production-only npm audits report zero vulnerabilities.
- No qualified SOC practitioner or actual screen-reader review has occurred. CF-001 remains a draft. The automated suite is Chromium-only and does not establish WCAG conformance.
- ADR-008 records the owner-directed Tauri 2 Windows installer as a separate follow-up. The documented default WebView2 bootstrapper is small but requires network access if the runtime is missing; Tauri documents an offline installer option adding about 127 MB.
- No production deployment occurred, and no production data collection was added.
- **Next task:** complete the owner review of Issue #12's Windows installer artifact and offline behavior; only then proceed to dependent Issue #13.

## Checkpoint — Windows installer implementation

- Issue #12 is being implemented on a feature branch based on `origin/main` at `7bb2fa19d54b8b55f872e866ccb1483d592ceafb`.
- The existing React app is reused inside a Tauri 2 Windows x64 NSIS installer. Native permissions are omitted because the app needs no Tauri commands or plugins.
- The installer workflow is configured as build-only: it does not publish a GitHub Release or deploy the app. It is set to upload one unsigned installer executable and record its SHA-256, byte size, source commit, and run link.
- Windows CI is configured to perform a silent install and check that the installed executable remains running for eight seconds. This does not prove a rendered GUI or offline flow; those still require owner review on Windows.
- WebView2 uses the small download bootstrapper and may need internet access during installation if the runtime is missing.
- No installer artifact or GitHub Actions result should be reported until the Windows workflow actually completes successfully on the PR head.
