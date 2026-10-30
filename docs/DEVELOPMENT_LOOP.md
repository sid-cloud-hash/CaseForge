# CaseForge — ChatGPT + GitHub Copilot Development Loop

**Purpose:** Run a disciplined, repeatable build–test–review–fix cycle with GitHub Copilot as the implementation agent and ChatGPT as the independent product/engineering reviewer.

**Current repository:** `sid-cloud-hash/CaseForge`  
**Current phase:** Phase 1 merged; Phase 2 is next.  
**Operating rule:** One active implementation issue, one feature branch/worktree, one pull request at a time.

## 1. Roles

### Product owner
- Sets priorities and retains final approval over merges, production releases, paid services, and material product changes.
- Supplies a Copilot session on the local computer when implementation is required.
- Reviews approvals that cannot be safely delegated (credentials, external spending, legal terms, public launch).

### ChatGPT — product architect and independent reviewer
- Maintains product requirements, roadmap, architecture decisions, issue acceptance criteria, and quality gates.
- Reviews actual GitHub pull-request diffs, changed files, workflow runs, and test evidence.
- Challenges case logic, data integrity, security, accessibility, performance, and product claims.
- Posts concrete, bounded fix requests on the existing PR.
- Rechecks the updated diff and CI after fixes.
- Recommends whether the PR is ready to merge; does not claim to have run local commands unless it actually has.

### GitHub Copilot — implementation agent
- Works from one assigned GitHub issue in a local worktree/feature branch.
- Reads the repository instructions and approved architecture first.
- Plans the bounded task, implements it, runs local checks, and opens/updates a PR.
- Fixes review findings on the same branch and reports exact results.
- Does not merge or deploy unless the product owner explicitly authorises it.

## 2. The closed-loop workflow

Repeat these steps for each implementation issue.

1. **Scope:** ChatGPT ensures the GitHub issue defines one coherent deliverable, dependencies, exclusions, and measurable acceptance criteria.
2. **Plan:** Copilot reads the current `main`, `AGENTS.md`, `.github/copilot-instructions.md`, and relevant `docs/`. It produces a plan before editing multi-file work.
3. **Implement:** Copilot works in a fresh worktree/feature branch from the latest `main`. It changes only what the issue requires.
4. **Self-test:** Copilot runs the repository's real scripts: formatting, lint, typecheck, unit/component tests, E2E tests where relevant, and production build. It records actual outputs.
5. **PR handoff:** Copilot opens one PR, explains changed files, dependencies, tests, screenshots/preview where useful, and known limitations. It does not merge.
6. **Independent review:** ChatGPT fetches PR metadata, changed-file list, patches/diff, comments, workflow runs, and job steps. Review is based on the actual branch, not only the Copilot summary.
7. **Decision:** ChatGPT classifies findings as:
   - **Blocker:** security/privacy defect, incorrect case answer, broken core path, failing test/build, data loss, scope violation, or material architecture issue.
   - **Required:** maintainability, accessibility, coverage, or workflow issue that should be corrected before merge.
   - **Suggestion:** non-blocking polish that can be scheduled later.
8. **Fix loop:** For blockers/required findings, ChatGPT posts a specific comment with exact paths, expected change, and verification. Copilot updates the same PR branch. Steps 4–7 repeat.
9. **Merge gate:** Only after the diff and CI pass does ChatGPT recommend merge. The product owner retains final merge approval under current repository rules.
10. **Next issue:** After merge, ChatGPT confirms the new `main` SHA and CI state, updates issue/roadmap status, then prepares the next dependent issue.

Never review only a screenshot or Copilot's verbal summary when a real PR diff and CI evidence are available.

## 3. Review checklist

### Scope and architecture
- Correct repository, issue, base branch, and feature branch.
- No unrelated refactor or unapproved product scope.
- No dependency or architecture added without reason.
- Existing instructions and documentation preserved.

### Code and product behaviour
- Correct component/state boundaries and clear naming.
- Useful empty, loading, validation, error, success, reset, and retry states.
- Responsive at narrow/mobile and wide/desktop sizes.
- No dead controls or placeholder actions presented as working features.
- User-entered content is rendered safely.

### Security and privacy
- No secrets, real customer data, personal logs, or credentials committed.
- No unexpected network requests, analytics, tracking, cookies, AI calls, or persistence.
- No privileged keys in browser code.
- Exports use safe filenames and correctly encoded text.
- Local-only MVP data remains local.

### Case-content validity
- Every record has stable IDs, coherent UTC timestamps, fictional provenance, and limitations.
- Each claim tests one proposition.
- Each answer cites exact evidence IDs and gives an independently reproducible rationale.
- Missing telemetry is not treated as proof of absence.
- An export job starting is not described as a completed transfer or exfiltration without completion/egress evidence.
- Draft content remains labelled as draft until independently reviewed by a qualified SOC practitioner.

### Quality evidence
- CI is successful on the PR head commit.
- Test counts and skipped tests are reported accurately.
- Production build succeeds.
- Browser smoke/E2E checks cover the changed flow.
- Manual accessibility checks are recorded where automation is insufficient.
- Dependency/runtime warnings are assessed rather than ignored.

## 4. Copilot Free quota strategy

The objective is to use the available allowance on valuable work, not to generate code merely to exhaust the meter.

1. Use one substantial Copilot session per issue; avoid parallel sessions touching the same files.
2. Put stable project context in repository instructions and issues; do not repeatedly paste the entire product brief.
3. Use Plan mode once for a substantial task, then implement the accepted plan.
4. Prefer a complete, testable vertical slice over cosmetic iterations or broad rewrites.
5. Prioritise work in this order:
   - Case 001 data model, answer rationale, and integrity tests.
   - Complete evidence explorer and claim assessment.
   - Local report builder and Markdown export.
   - Accessibility, responsive, security, and E2E hardening.
6. Retain allowance for genuine debugging. Do not enable paid overages. Stop when the included allowance is exhausted.
7. Check the live Copilot usage display; do not infer exact remaining credits from the plan name.

## 5. Current implementation queue

| Order | GitHub issue | Deliverable | Depends on |
|---|---|---|---|
| Complete | #2 | React/Vite/TypeScript foundation, tests, CI | Architecture |
| Next | #3 | Synthetic Case 001 model, content, answer key, integrity tests | #2 merged |
| Next | #4 | Evidence exploration, claim audit, local feedback, report export | #2 and #3 merged/reviewed |
| Later | #5 | Technical, accessibility, security, content, and usability QA | #4 merged/reviewed |

Do not start #4 against unreviewed case structures. Do not treat #5 as a substitute for independent practitioner review.

## 6. Tooling and unattended-work limitations

- GitHub connector access lets ChatGPT inspect and modify repository content, issues, pull requests, and review comments; it does not expose a control to start or supervise a Copilot desktop agent session.
- Copilot desktop sessions run on the user's local computer. They may stop for permission prompts, environment errors, quota exhaustion, network interruptions, or machine sleep.
- ChatGPT cannot keep the local desktop app running or continue this loop in the background after a conversation response.
- The Remote Desktop Commander device must be online and authorised before local desktop/terminal work can be attempted. An offline device cannot be operated.
- GitHub Actions can run repository tests after a push/PR, but CI does not replace Copilot's implementation agent or ChatGPT's independent review.
- Never claim unattended progress or future completion unless a supported automation has actually been configured and reports its result.

## 7. Current checkpoint — 30 October 2026

- Phase 1 PR #6 is merged.
- The CI workflow uses `actions/checkout@v7`, `actions/setup-node@v7`, Node.js 24, and `ubuntu-26.04`.
- The follow-up CI run associated with the PR head completed successfully.
- No production deployment has been configured.
- Issue #3 is the next implementation task.
- The first practice case and answer key still require independent SOC practitioner review before commercial release.
