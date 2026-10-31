# CaseForge Continuous Quality Improvement

## Purpose and guardrails

The quality evaluation is a development aid, not production application logic.
It measures existing commands and browser journeys, identifies evidence-backed
follow-up work, and records the exact source revision. It cannot modify
application code, approve changes, merge pull requests, deploy, publish
releases, or grant release authority.

Run the single evaluation entry point:

```sh
npm run quality:report
```

It executes the existing npm checks, unit/component and Chromium E2E suites,
dependency audits, web build, and Cargo formatting/metadata checks. Native
Vitest and Playwright JSON reporters provide test totals and names. The command
captures each exit code and its stdout/stderr, continues after individual
command failures, writes a JSON report and a Markdown report, and exits
nonzero if a required automated check fails or its required evidence is
unavailable or skipped. Manual reviews remain explicitly unverified without
being represented as automated passes. It records exact raw
and gzip sizes from the generated HTML, CSS, and JavaScript files.

Each run gets a unique directory under `artifacts/quality/`; the directory is
git-ignored so reports never become source inputs. Windows CI supplies the
installer that it just built, its signature result, source commit, workflow URL,
and install/startup smoke outcomes. Without an explicit installer path the
report says unavailable and does not search for or substitute an older file.
The report does not claim that a process-startup smoke test proves the rendered
UI or offline learner journey.

The axe Playwright integration is pinned as a development-only dependency. It
scans the overview, case briefing, evidence explorer, claim audit, feedback,
report editor, report preview, and keyboard entry state. All violation
severities and node summaries are retained. Serious/critical violations fail
the evaluation; other severities remain visible for prioritisation. Automated
scans are not a WCAG conformance claim and do not replace manual review.

## Measurement and acceptance method

Every improvement record follows:

1. **Observed weakness:** reproducible evidence, not generated activity.
2. **Hypothesis:** explain how the focused change should address it.
3. **Baseline:** point to the source revision and concrete before-state.
4. **Acceptance criteria:** measurable conditions set before the change.
5. **Change and challenge:** run focused tests and relevant regression checks.
6. **Comparison:** report actual deltas, failures, skipped checks, and limits.
7. **Decision:** accept only a verified improvement without an unreviewed
   regression; otherwise reject or revise the hypothesis.
8. **Next opportunity:** choose from actual severity, privacy/data integrity,
   broken functionality, learner impact, reproducibility, expected benefit,
   effort, and regression risk.

There are no weighted quality scores. The scorecard reports evidence, status,
limitations, and human-review ownership independently for each dimension.
Three consecutive iterations without measurable improvement require stopping
and revising the hypothesis rather than producing more code.

## Evidence-based scorecard

The initial evidence is in [`QUALITY_BASELINE.md`](QUALITY_BASELINE.md) and its
machine-readable counterpart [`QUALITY_BASELINE.json`](QUALITY_BASELINE.json).
Each evaluation report refreshes these dimensions without assigning arbitrary
numeric scores:

| Dimension                        | Evidence recorded                                                                      | Human or remaining verification                           |
| -------------------------------- | -------------------------------------------------------------------------------------- | --------------------------------------------------------- |
| Product completeness             | Implemented learner workflow and available case scope                                  | Roadmap completeness is a product-owner decision          |
| Functional correctness           | Unit/component and browser test results, including failures and skips                  | Representative learner outcomes                           |
| UX and visual quality            | Responsive and keyboard journey evidence                                               | Real-device and learner review                            |
| Accessibility                    | axe violations by severity and scanned state                                           | Screen-reader/manual review; no conformance claim         |
| Security and privacy             | Full/production dependency audit and E2E privacy journey                               | Human security review                                     |
| Training content accuracy        | Synthetic case and evidence-integrity status                                           | Independent qualified SOC practitioner review             |
| Application performance          | HTML/CSS/JavaScript raw and gzip sizes; build duration where available                 | No unapproved performance budget or real-device claim     |
| Architecture and maintainability | Lint, TypeScript, Cargo format/metadata, dependency results                            | Independent architecture review                           |
| Offline reliability              | Explicit offline check status                                                          | Owner-run installed-app flow and export                   |
| Installer reliability            | Fresh artifact identity, size, hash, signature, build and startup status when supplied | Rendered UI and full offline learner journey              |
| Testing and regression stability | Exact unit/E2E names, totals, failures, skips, and flaky E2E count                     | Long-term flake rate requires repeated runs               |
| Documentation                    | Formatting command and current documentation references                                | Product-owner review of claims                            |
| Genuine learner experience       | Only intentionally supplied, consented feedback evidence                               | Voluntary learner/instructor validation; never fabricated |

## Improvement ledger

### Iteration 1 — Make quality results reproducible

- **Date / issue:** 31 October 2026 / [Issue #13](https://github.com/sid-cloud-hash/CaseForge/issues/13).
- **Observed weakness:** The first baseline command `npm run lint` failed because
  ESLint traversed generated JavaScript under `src-tauri/target`. The existing
  format gate also did not cover newly maintained quality documentation.
- **Hypothesis:** Excluding generated native build output and formatting the
  files this feature owns will make the checks reproducible without changing
  application behavior.
- **Baseline:** Commit `01b887a96f948bec58e3f8e431d6632735b83e15`;
  lint failed on two generated files. The base unit and browser suites passed
  19/19 and 8/8 respectively.
- **Acceptance criteria:** `npm run lint` passes with `src-tauri/target`
  present; existing functional tests remain passing; the exact Linux and
  Windows PR workflows succeed.
- **Change:** Exclude only generated `src-tauri/target` from ESLint; add the
  unified report command and targeted axe scans. No learner-facing behavior,
  case answer key, data persistence, or network activity is changed.
- **Before/after result:** The baseline lint failed on generated Tauri output;
  the unified local evaluation now passes all required automated checks,
  including lint, 59/59 unit/component tests, 16/16 Chromium tests, both npm
  audits with zero vulnerabilities, Cargo formatting/metadata, and the
  production build. It records an 8/8 axe scan result with zero findings at
  every severity. The report measured HTML 664/394, CSS 32,296/6,327, and
  JavaScript 266,079/80,418 raw/gzip bytes; the current web build took 3,755 ms.
  Exact PR-head checks passed on commit `a2f6a3309b5e77a2e0cbddf3e2b7188b7f942061`:
  [Linux CI](https://github.com/sid-cloud-hash/CaseForge/actions/runs/41229049872)
  and [Windows installer CI](https://github.com/sid-cloud-hash/CaseForge/actions/runs/41229049907)
  each report 59/59 unit/component tests, 16/16 Chromium tests, and zero axe
  violations across eight scans. Windows also built and startup-smoke-tested the
  fresh 1,946,838-byte installer (SHA-256
  `bcc75b6276110a8155e16ce352f5d93afc7aa37c917f96d19be07c711c5da239`).
- **Decision:** Exact PR-head CI accepts the lint and evaluation hypothesis.
  The local report remains useful as pre-change/iteration evidence but reflects
  the dirty implementation worktree.
- **Next opportunity:** Qualified practitioner review, manual screen-reader
  testing, and owner-verified offline desktop learner-flow/export remain
  higher-value human gates than cosmetic changes.

### Iteration 2 — Make the report preview keyboard-scrollable

- **Date / issue:** 31 October 2026 / [Issue #13](https://github.com/sid-cloud-hash/CaseForge/issues/13).
- **Observed weakness:** The first axe run found one serious
  `scrollable-region-focusable` violation on the report preview `<pre>` in both
  the report editor and report preview states.
- **Hypothesis:** Making the scrollable report preview keyboard-focusable and
  giving it a visible focus outline will allow keyboard users to reach and
  scroll the complete generated report.
- **Baseline:** Before the change, the report editor and preview each had one
  serious violation; the other six scanned states had none.
- **Acceptance criteria:** Every required page state has zero critical or
  serious axe violations; the report preview remains safely rendered as text;
  keyboard and full regression journeys pass.
- **Change:** Added `tabIndex={0}` to the scrollable preview and a visible
  `:focus-visible` outline; added eight state-specific axe scans.
- **Before/after result:** The full Chromium journey now tabs to the report
  preview and asserts both focus and its visible 3 px outline. All 16 browser
  tests pass, and the eight axe state scans found zero critical, serious,
  moderate, or minor violations. Exact PR-head Linux and Windows workflows
  passed on commit `a2f6a3309b5e77a2e0cbddf3e2b7188b7f942061` (runs
  [41229049872](https://github.com/sid-cloud-hash/CaseForge/actions/runs/41229049872)
  and
  [41229049907](https://github.com/sid-cloud-hash/CaseForge/actions/runs/41229049907)).
- **Decision:** Automated acceptance criteria pass. No WCAG conformance or
  manual screen-reader claim is made.
- **Next opportunity:** Manual screen-reader testing and practitioner review
  remain outstanding; do not treat axe results as a substitute.

## Voluntary learner and instructor feedback

Use the separate [feedback protocol](LEARNER_FEEDBACK_PROTOCOL.md). The app
does not add analytics, forms, session replay, or automatic transmission.
Feedback is gathered only through an explicitly voluntary, consent-based
session outside the application. Do not collect reports, answers, personal
information, credentials, or private investigation notes.
