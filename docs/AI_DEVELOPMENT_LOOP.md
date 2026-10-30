# CaseForge — ChatGPT + GitHub Copilot Development Loop

**Status:** Operating procedure, 30 October 2026  
**Purpose:** Use two coding/reasoning systems without duplicating work, losing decisions, or accepting unverified agent output.

## 1. Shared project source of truth

GitHub repository: `sid-cloud-hash/CaseForge`

The repository is authoritative for:
- product requirements and accepted architecture;
- current MVP scope and implementation plan;
- synthetic case content and its answer key;
- security, privacy, accessibility, and quality standards;
- issues, branches, commits, pull requests, CI results, and release decisions.

Project instructions:
- `AGENTS.md`
- `.github/copilot-instructions.md`
- `docs/ARCHITECTURE.md`
- `docs/ARCHITECTURE_DECISIONS.md`
- `docs/MVP_SCOPE.md`
- `docs/QUALITY_GATES.md`

Do not rely on an agent chat transcript as the only record of a material decision. Record accepted decisions in these files or the relevant issue/PR.

## 2. Responsibility split

### ChatGPT — product architect, research lead, and independent reviewer
- Translate product goals into bounded issues and acceptance criteria.
- Research and verify niche/current technical claims where necessary.
- Propose and document architecture decisions.
- Review Copilot's plan before implementation.
- Inspect actual Git diffs rather than relying on completion summaries.
- Review test coverage, security/privacy boundaries, accessibility, content validity, and build results.
- Request focused corrections and verify that the corrected commit passes CI.
- Where repository access allows, ChatGPT may directly create documentation, issues, comments, review notes, and code changes. Direct ChatGPT GitHub operations do not consume GitHub Copilot AI credits.

### GitHub Copilot desktop — local implementation agent
- Work from a specific GitHub issue and the current repository instructions.
- Inspect the local worktree and propose a plan.
- Implement the approved scope on a dedicated branch/worktree.
- Run the actual local commands and fix implementation failures.
- Commit/push the branch and open/update its pull request.
- Report changed files, exact commands/results, known limitations, and the PR URL.

Copilot's local agent is not remotely controllable through this repository connector. It must be started in the desktop app on a connected computer. If the device is offline, ChatGPT cannot start the local session or consume its Copilot allowance on the user's behalf. Do not imply unattended/background Copilot work.

### GitHub — shared handoff and history
- Issues define work and acceptance criteria.
- Feature branches isolate changes.
- Pull requests hold diffs, discussion, checks, and merge decisions.
- GitHub Actions runs automated verification after pushes/PR changes.
- The default branch contains only reviewed and accepted work.

### GitHub Actions — automated quality gate
Actions runs install, format, lint, type-check, tests, browser smoke checks, and build based on the workflow. Actions usage is subject to GitHub Actions minutes/storage limits, not Copilot AI credits.

## 3. The repeatable loop

### Step A — Define one bounded issue
ChatGPT creates an issue with:
- objective and user value;
- files/systems likely affected;
- in-scope work and explicit exclusions;
- acceptance criteria;
- required automated/manual checks;
- security, privacy, accessibility, and content risks;
- dependencies and stop conditions.

One issue should represent one coherent milestone. Do not combine architecture, foundation, case content, UI, report export, and launch into a single giant agent run.

### Step B — Copilot inspects and plans
In the Copilot desktop app:
1. Open the CaseForge repository.
2. Start a local session in a new worktree based on the latest `main`.
3. Use Plan mode and Auto model where required by Copilot Free.
4. Read `AGENTS.md`, `.github/copilot-instructions.md`, and the issue's referenced docs.
5. Return a file-by-file plan, dependencies, commands, risks, and acceptance mapping.
6. Make no edits until the plan is reviewed/approved.

### Step C — Approve the scope, not the agent blindly
ChatGPT (and the product owner for material business decisions) checks:
- Does the plan match the issue?
- Does it follow the accepted architecture?
- Are changes minimal and reviewable?
- Are there new dependencies, external services, secrets, or costs?
- Are security/privacy and accessibility implications addressed?
- Are tests defined for the changed behaviour?

If not, revise the plan before implementation.

### Step D — Implement on the feature branch
Copilot implements only the approved issue:
- preserve unrelated docs and files;
- do not commit application work directly to `main`;
- do not add deferred roadmap features;
- do not deploy, change production settings, or incur spending;
- run the exact test commands;
- fix failures before opening/updating the PR.

### Step E — Open/update PR and run CI
The PR must state:
- purpose and summary;
- files and dependencies changed;
- implementation decisions;
- commands executed and actual results;
- CI status;
- manual checks performed and checks not performed;
- screenshots/previews when UI changes;
- known limitations and risks.

GitHub Actions must pass on the latest PR head SHA. A previous green run does not validate a newer commit.

### Step F — Independent ChatGPT review
ChatGPT inspects:
- the current PR metadata and exact diff;
- all changed source, config, workflow, and dependency files;
- CI run/job/step results;
- test coverage versus acceptance criteria;
- error handling and edge cases;
- security, privacy, data collection, and secret exposure;
- keyboard, screen-reader, contrast, and responsive behaviour for UI changes;
- technical accuracy and answer-key evidence traceability for case content.

The review must identify which checks are automated, which are manual, and which remain unverified. Do not claim a full accessibility or practitioner audit based on automated checks.

### Step G — Correction loop
For each material issue:
1. ChatGPT leaves a specific, reproducible PR comment.
2. Copilot fixes only the identified scope on the same branch.
3. The updated commit triggers CI.
4. ChatGPT rechecks the changed diff and current CI result.
5. Repeat until all acceptance criteria pass or a safe blocker is documented.

Do not ask Copilot to regenerate the whole app to address a small defect.

### Step H — Merge and next issue
Merge only when:
- scope is complete;
- latest CI is green;
- no unresolved material review findings remain;
- the change does not violate approved architecture or quality gates;
- any required practitioner/content review is recorded.

Production deployment, custom domains, public release, purchases, external spending, and irreversible account/security changes require explicit product-owner approval. After merge, close the issue and start the next dependency-ready issue.

## 4. Copilot Free quota strategy

- The owner currently reports Copilot Free and the desktop app. Check the account's current usage display; do not assume a paid-plan allowance or a fixed Free AI-credit number.
- Copilot's monthly AI-credit allowance is distinct from inline code completions.
- GitHub Actions runs and ChatGPT's GitHub connector operations do not use Copilot AI credits.
- Use Copilot for high-value local multi-file implementation, complex debugging, and test-driven changes—not for repeating architecture discussions already recorded in the repository.
- Use one focused Plan session per issue, then one implementation session where possible.
- Avoid parallel Copilot sessions touching overlapping files.
- Use targeted inline completions for genuinely small edits.
- Keep enough allowance for real defects and CI failures. Consuming 100% of quota is not itself a success metric.
- Do not enable paid overages or incur extra spending to exhaust a usage target.
- When Copilot quota is exhausted or the desktop is offline, ChatGPT can continue direct repository work and CI-driven iteration where its tools permit, but this does not consume Copilot quota.

## 5. Stop conditions

Stop and escalate to the product owner if a task would:
- expand the approved product scope materially;
- require paid services, a payment method, or additional spending;
- add authentication, analytics, tracking, live AI, user-data storage, or third-party data transfers;
- expose real personal data, credentials, customer logs, or other secrets;
- claim professional validation or certification without qualified review;
- make production public or change production data;
- require a manual user action that ChatGPT cannot perform through connected tools.

## 6. Current CaseForge sequence

1. **Phase 1 — Application foundation:** merged as PR #6.
2. **Phase 2 — Case 001 content and integrity tests:** PR #7; draft pending automated checks and independent SOC practitioner review.
3. **Phase 3 — Learner investigation and report:** Issue #4; depends on approved Case 001 data.
4. **Phase 4 — Technical, accessibility, security, and content QA:** Issue #5.
5. **Phase 5 — Static preview and launch readiness:** owner-managed Cloudflare setup and explicit production approval.

Do not begin paid case packs, accounts, cloud saves, protected instructor content, payments, analytics, or live AI before customer evidence and a separate architecture decision justify them.
