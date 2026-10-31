# CaseForge — Engineering Quality Gates

A feature is not complete merely because the interface renders or an AI agent says it is done.

## Gate 1 — Requirements
- Acceptance criteria are explicit.
- Scope is consistent with the approved MVP.
- User-visible claims match actual functionality.
- Edge cases and failure states are described.

## Gate 2 — Implementation
- Changes are focused and reviewable.
- Code is maintainable and typed where the selected stack supports it.
- No secrets, real incident data, or unsupported product claims are introduced.
- Loading, empty, error, and success states are considered.

## Gate 3 — Automated verification
Run the checks that actually exist in the repository:
- `npm run quality:report` for the unified JSON/Markdown evaluation; its
  nonzero exit means a required check failed or evidence was incomplete.
- Format and lint checks.
- TypeScript type checking.
- Unit and component tests.
- Critical-path end-to-end test in CI.
- axe accessibility scans of the overview and core Case 001 stages in CI.
- Full and production-only dependency audits.
- Cargo formatting and locked metadata validation where Rust is available.
- Production build.

Record command, result, and any skipped checks. Do not report a skipped check as passing.
The quality report is generated beneath the ignored `artifacts/quality/`
directory and uploaded by CI. It records its source commit, branch, timestamp,
command diagnostics, test names/counts, build assets, audits, accessibility
findings, optional fresh Windows installer metadata, and explicit manual
limitations. An absent installer or unperformed manual check is unavailable or
not verified, never inferred from an older artifact.

## Gate 4 — Product usability and accessibility
- Core flow works start to finish.
- Navigation and controls have meaningful labels.
- Keyboard-only use is possible.
- Focus is visible and predictable.
- Feedback is announced to assistive technology.
- Contrast and text sizing are readable.
- Layout works at narrow and wide viewports, including zoom/reflow.
- Reduced-motion preferences are respected.
- No important action is a dead link or placeholder disguised as a working feature.

## Gate 5 — Security and privacy
- Untrusted inputs are safely handled and safely exported.
- No secret is exposed in client bundles or repository history.
- No unexpected network calls, analytics, cookies, or persistent learner data are added.
- Automated axe results are reported with severity; they do not establish WCAG conformance.
- Third-party services and data collection match the approved privacy plan.

## Gate 6 — Cybersecurity content validity
- Evidence timestamps and records are internally consistent.
- Claim labels and answer explanations are independently reproducible.
- Limitations and uncertainty are explicit.
- No evidence gap is misrepresented as proof of absence.
- Case is reviewed by a qualified practitioner before commercial release.

## Gate 7 — Release review
- Pull request is reviewed.
- CI passes on the exact commit being merged.
- Known issues are documented.
- Version and change notes are prepared.
- Rollback or recovery approach is known for production changes.
- Product-owner approval is recorded before merge/deployment.
