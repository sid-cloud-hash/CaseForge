# CaseForge — Copilot Free Sprint

**Purpose:** Use the available Copilot Free allowance on high-value, independently reviewable work. Do not generate code just to consume credits.

## Important plan constraints
The owner reports Copilot Free with 100% of the current allowance remaining, using the GitHub Copilot desktop app. Free access is limited; available model selection may be Auto-only and agent usage may be capped. Check the app's current usage display before and after substantial tasks. Do not assume paid-plan credit quantities or cloud-agent access.

## Recommended app setup
1. Open the GitHub Copilot desktop app and sign in to the GitHub account that can access `sid-cloud-hash/CaseForge`.
2. Add/clone the private repository.
3. Start with a **local** session on this computer, using a **new worktree** based on `main` if available. Avoid cloud mode unless the app explicitly confirms it is included and available on this plan.
4. Use **Plan** mode for the first session. Model selection may be limited to Auto on Copilot Free.
5. Keep tool permissions on Ask/Assisted. Do not enable unrestricted approvals for shell or destructive commands.
6. Review the plan before switching to implementation.
7. Keep one major task per session. Do not run parallel sessions on overlapping files.

## Sprint sequence
### Session 1 — Repository assessment and architecture proposal
- Read `AGENTS.md` and all current `docs/` instructions.
- Inspect the repository and identify that the committed repository may initially contain only documentation.
- Compare a minimal static/SPA frontend, React + Vite, and Next.js.
- Recommend the simplest stack that satisfies the approved MVP and deployment requirements.
- Evaluate whether Supabase is genuinely required in MVP.
- Produce a plan, data-flow diagram, security boundaries, testing setup, dependency list, and cost assumptions.
- Do not implement code or make architecture choices final without owner approval.

### Session 2 — Foundation
After the owner approves the architecture:
- Create a feature branch/worktree.
- Scaffold the chosen app.
- Configure formatting, lint, type-check, tests, and build.
- Establish design tokens, responsive layout, accessibility conventions, and error handling.
- Add a README with exact setup/test commands.
- Run every configured check and open a pull request. Do not merge.

### Session 3 — First vertical slice
After foundation review:
- Implement one complete synthetic case.
- Add evidence search/filter and detail views.
- Add claim adjudication and evidence-linked rationale.
- Add transparent scoring and a report builder/export.
- Test case data, scoring, report export, and untrusted input handling.
- Open a separate pull request. Do not merge.

## Credit discipline
- Use one good Plan-mode prompt rather than several exploratory chats.
- Give Copilot the project documents rather than pasting long context repeatedly.
- Use agent sessions for cohesive multi-file work. Use quick chat for small clarifications.
- Inline completions are useful for small edits, but do not spend agent allowance on cosmetic changes.
- Stop when a task passes its acceptance criteria. Do not ask the agent to regenerate the entire application for stylistic preference.
- Do not deliberately consume every last credit if it would reduce quality or prevent fixing a real defect. Zero leftover usage is not a product goal.

## First prompt
Read `AGENTS.md`, `docs/PRODUCT_BRIEF.md`, `docs/MVP_SCOPE.md`, `docs/CASE_CONTENT_STANDARD.md`, `docs/SECURITY_BASELINE.md`, and `docs/QUALITY_GATES.md`. Inspect every existing repository file. In Plan mode only, assess the repository and propose the leanest maintainable architecture and implementation plan for the MVP. Compare static frontend, React + Vite, and Next.js; assess the need for Supabase; specify accessibility, test, security, deployment, and cost implications. Do not modify files, install dependencies, create a backend, or commit anything. Return a decision-ready proposal with explicit trade-offs and unresolved questions.
