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
  Commands that exit with code 0 but leave live descendant processes are
  reported as failed (`EORPHANED`) after bounded, identity-verified cleanup.
- The Windows installer workflow uses `npm run quality:report -- --automation-only`
  for its automated CI check. This selects only the automated-check exit status;
  the report still records the full evaluation and blocked release readiness.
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
limitations. CI reports distinguish the tested checkout SHA from the PR head
or pushed commit SHA and mark mismatches or missing identity as incomplete.
Dirty working trees, unavailable test reports, skipped tests, and retried
flaky browser tests are not represented as clean functional verification.
Commands have bounded timeouts; a timeout fails that check, records its
diagnostics, and does not prevent later checks from running. An absent
installer or unperformed manual check is unavailable or not verified, never
inferred from an older artifact.
On Windows, timeout cleanup also uses a process-tree snapshot fallback so
descendants can be terminated even when the original command process has
already exited.

The CI step and job timeouts leave room for the quality runner's sequential
command limits, report generation, runner setup, and artifact upload. The
Linux command limits total 81 minutes at their configured maxima; its quality
step allows 100 minutes and the job allows 140. The Windows quality commands
total 80 minutes (85 if the optional UI smoke is enabled); its quality step
allows 100 minutes. The Windows job allows 180 minutes for setup, the
30-minute installer build, the 10-minute install/startup check, the quality
report, and artifact uploads. These are upper bounds, not expected run
durations.

On Linux, the quality runner installs the pinned Playwright Chromium without
apt, then separately checks the installed headless shell's shared libraries
with `ldd` and launches it against a local page. Missing libraries, an absent
executable, or launch failure fail the preflight; E2E tests remain required.
This assumes the runner supplies native libraries and does not install extra
international fonts. The Windows installation command remains unchanged.

The Windows installer workflow silently installs the fresh package and checks
that the **installed executable** remains running during a startup smoke. It
requires a previously unused install target, verifies that the launched
executable is inside that target, and records the installed executable hash
alongside the exact installer hash. The optional W3C UI smoke also rejects an
executable path outside the supplied fresh install directory.
It does not perform the installed UI journey: hosted attempts failed at
WebDriver session creation with `DevToolsActivePort file doesn't exist`.
Automated CI may pass when the required automated checks pass, but the full
evaluation remains incomplete without installed UI evidence, and release
readiness remains blocked pending owner approval and manual checks. An attempted
UI command that fails, or missing, malformed, or mismatched evidence from an
attempt, still makes the automated evaluation non-passing.

The UI smoke emits a versioned receipt only after every assertion and process
cleanup succeeds. The quality report independently hashes the installer and
installed executable and validates them against the receipt's installer source
commit, application source-tree hash, tested checkout, and execution
provenance. A valid local receipt is reported as **owner-run evidence passed
for identical binary**; it never changes the separate **hosted UI smoke**
status. An arbitrary `CASEFORGE_DESKTOP_UI_SMOKE_STATUS=passed` string is not
evidence. The receipt contains no learner content or local paths. Neither
hosted nor owner-run UI journeys, nor their limited WebView Resource Timing
check, establishes OS-level network isolation. First installation may still
require network access to download the WebView2 runtime when it is absent; the
owner manual checklist is in
[`WINDOWS_DESKTOP_VERIFICATION.md`](WINDOWS_DESKTOP_VERIFICATION.md).

Receipts are unsigned, so hash/source/run validation proves only consistency of
the recorded identifiers with the measured files; it is not cryptographic
proof that a WebDriver journey ran. Owner-run evidence is a transparent
self-attestation emitted by the smoke script only after all assertions and
cleanup pass. A gate that specifically requires independent hosted automation
must still receive a successful hosted smoke command and matching hosted
receipt; owner evidence does not override a failed hosted command.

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
