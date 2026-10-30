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
- Formatting.
- Lint.
- Type checking.
- Unit tests.
- Integration tests where applicable.
- Production build.

Record command, result, and any skipped checks. Do not report a skipped check as passing.

## Gate 4 — Product usability
- Core flow works start to finish.
- Navigation and controls have meaningful labels.
- Keyboard-only use is possible.
- Focus is visible and predictable.
- Contrast and text sizing are readable.
- Layout works at narrow and wide viewports.
- Reduced-motion preferences are respected.
- No important action is a dead link or placeholder disguised as a working feature.

## Gate 5 — Security and privacy
- Untrusted inputs are safely handled.
- No secret is exposed in client bundles or repository history.
- Authorization and data isolation are tested if applicable.
- Third-party services and data collection match the approved privacy plan.

## Gate 6 — Cybersecurity content validity
- Evidence timestamps and records are internally consistent.
- Claim labels and answer explanations are independently reproducible.
- Limitations and uncertainty are explicit.
- Case pack is reviewed by a qualified practitioner before commercial release.

## Gate 7 — Release review
- Pull request is reviewed.
- Known issues are documented.
- Version and change notes are prepared.
- Rollback or recovery approach is known for production changes.
- Product-owner approval is recorded before merge/deployment.
