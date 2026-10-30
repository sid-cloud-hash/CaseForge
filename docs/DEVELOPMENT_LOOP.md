# CaseForge — ChatGPT + GitHub Copilot Development Loop

**Purpose:** A repeatable build–test–review–fix cycle with GitHub Copilot as implementation agent and ChatGPT as independent product/engineering reviewer.

**Repository:** `sid-cloud-hash/CaseForge`  
**Current checkpoint:** Phase 1 merged. Phase 2 / Issue #3 is next.  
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
| Next | #3 | Synthetic Case 001 model, content, answer key, integrity tests | #2 merged |
| Next | #4 | Evidence explorer, claim audit, local feedback, report export | #2 and #3 reviewed |
| Later | #5 | Technical, accessibility, security, content, and usability QA | #4 reviewed |

Do not begin #4 against unreviewed case structures. Practitioner review remains necessary before commercial release.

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
