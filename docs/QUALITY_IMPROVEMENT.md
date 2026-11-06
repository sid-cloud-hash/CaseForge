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
unavailable or skipped. Missing or skipped test suites, flaky retries, dirty
source, or an unverified/mismatched CI source identity make the evaluation
incomplete rather than a positive functional/reproducibility claim. Every
command has a bounded timeout; a timed-out command fails with diagnostics and
the remaining safe checks continue. Manual reviews remain explicitly
unverified without being represented as automated passes. It records exact raw
and gzip sizes from the generated HTML, CSS, and JavaScript files.

Each run gets a unique directory under `artifacts/quality/`; the directory is
git-ignored so reports never become source inputs. Windows CI supplies the
installer that it just built, its signature result, source commit, workflow URL,
and install/startup smoke outcomes. Hosted CI does not run the installed-app
UI journey after repeated Tauri W3C WebDriver session-creation failures; the
quality report records the UI smoke as not performed rather than a pass. The
local `npm run test:desktop-ui` script remains available and targets the
installed executable through `tauri-driver`, Microsoft Edge WebDriver, and
Selenium. When run successfully, it verifies the Case 001 UI, evidence search,
claim feedback, report preview and Markdown Blob, and inspects WebView Resource
Timing entries for external HTTP(S) origins. This is a limited browser-side
observation, not comprehensive network monitoring. The workflow does not
emulate renderer offline mode or OS-level network disconnection; the latter
remains an owner manual check. Without an explicit installer path the report
says unavailable and does not search for or substitute an older file. The
WebView2 bootstrapper can need internet on first install if the runtime is
absent. See
[`WINDOWS_DESKTOP_VERIFICATION.md`](WINDOWS_DESKTOP_VERIFICATION.md) for the
owner's remaining manual checks.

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

| Dimension                        | Evidence recorded                                                                       | Human or remaining verification                           |
| -------------------------------- | --------------------------------------------------------------------------------------- | --------------------------------------------------------- |
| Product completeness             | Implemented learner workflow and available case scope                                   | Roadmap completeness is a product-owner decision          |
| Functional correctness           | Unit/component and browser test results, including failures and skips                   | Representative learner outcomes                           |
| UX and visual quality            | Responsive and keyboard browser journeys; installed WebView2 Case 001 and report flow   | Real-device and learner review                            |
| Accessibility                    | axe violations by severity and scanned state                                            | Screen-reader/manual review; no conformance claim         |
| Security and privacy             | Full/production dependency audit and E2E privacy journey                                | Human security review                                     |
| Training content accuracy        | Synthetic case and evidence-integrity status                                            | Independent qualified SOC practitioner review             |
| Application performance          | HTML/CSS/JavaScript raw and gzip sizes; build duration where available                  | No unapproved performance budget or real-device claim     |
| Architecture and maintainability | Lint, TypeScript, Cargo format/metadata, dependency results                             | Independent architecture review                           |
| Offline reliability              | OS-level offline evidence supplied by owner, if any                                     | Owner-run OS-disconnected installed-app flow and export   |
| Installer reliability            | Fresh artifact identity, size, hash, signature, build, startup, and installed UI status | OS-level offline flow and owner visual review             |
| Testing and regression stability | Exact unit/E2E names, totals, failures, skips, and flaky E2E count                      | Long-term flake rate requires repeated runs               |
| Documentation                    | Formatting command and current documentation references                                 | Product-owner review of claims                            |
| Genuine learner experience       | Only intentionally supplied, consented feedback evidence                                | Voluntary learner/instructor validation; never fabricated |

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

### Iteration 3 — Make quality evidence complete and desktop verification honest

- **Date / issue:** 31 October 2026 / [Issue #16](https://github.com/sid-cloud-hash/CaseForge/issues/16).
- **Observed weakness:** The report could imply functional confidence when
  suites were missing or incomplete, did not distinguish tested checkout from
  PR source identity, treated dirty local source as reproducible, and did not
  bound commands. Windows CI only checked installer startup, not the rendered
  installed experience.
- **Hypothesis:** Explicit evidence states, identity checks, and command
  timeouts will prevent missing evidence from appearing successful. A
  Tauri-documented W3C WebDriver journey against the installed executable will
  add repeatable desktop UI evidence without app plugins, debugging flags, or
  runtime permissions; offline network behavior will remain explicitly
  unverified until an owner tests it at the operating-system level.
- **Baseline:** Merged PR #15 at
  `febd6cba08664ee50777fd64c39a5af67e23b2ab`; Linux and Windows CI passed on
  that exact head. Its Windows workflow installed and launched the app but did
  not exercise the UI or offline renderer journey.
- **Acceptance criteria:** Missing, skipped, flaky, dirty, or unverifiable
  source evidence cannot produce a passed evaluation or positive functional
  correctness claim; CI reports tested and source SHAs; commands time out with
  diagnostics and subsequent checks continue; attempt Windows CI coverage of
  the fresh installed executable through Case 001, evidence search, claim
  feedback, report preview/Markdown generation, and a limited Resource Timing
  check for external HTTP(S) origins; documentation states that OS-level
  offline use is unverified and preserves the first-install WebView2 runtime
  limitation.
- **Tooling decision:** Tauri documents direct Selenium control of
  `tauri-driver` as a supported W3C route on Windows. The documented Tauri
  WebdriverIO setup was evaluated, but a temporary WDIO 9 install added 468
  packages and its `npm audit` reported 23 vulnerabilities; those packages
  were removed. The selected `selenium-webdriver` 4.51.0 is Apache-2.0,
  supports Node.js 22+, and added 17 packages with zero vulnerabilities
  reported by `npm install`. The Windows workflow tested pinned
  `tauri-driver` 2.1.0 (stable; Rust 1.90 minimum) and Microsoft Edge WebDriver
  matching Edge's first three version components, as Microsoft requires; the
  WebView2 runtime version is separate. See the [Tauri WebDriver overview](https://v2.tauri.app/develop/tests/webdriver/),
  [Tauri Selenium example](https://v2.tauri.app/develop/tests/webdriver/example/selenium/),
  and [Microsoft Edge WebDriver requirements](https://learn.microsoft.com/en-us/microsoft-edge/webdriver/).
- **Change and result:** The report now preserves exact checkout and
  event-specific source identities, marks dirty or missing evidence
  incomplete, retains retry outcomes, prioritises recommendations, and
  terminates timed-out command trees while continuing later checks. Windows
  CI silently installs the NSIS app and verifies the installed process startup.
  Hosted attempts to run the installed-app W3C Selenium journey failed before
  the journey with `SessionNotCreatedError: DevToolsActivePort file doesn't
exist` across Windows 2022/2025 and compatible EdgeDriver selections.
  Process-tree cleanup and an Evergreen WebView2 update did not resolve it.
  The local UI smoke script remains available; CI no longer installs drivers
  or invokes it, and the quality report records the hosted UI smoke as not
  performed rather than weakening evidence semantics. The focused report
  suite passed 66/66 tests in the final local targeted run.
  `npm run quality:report` completed all 12 command checks successfully:
  install, format, lint, type-check, 84/84 unit/component tests, 16/16
  Chromium tests with zero flaky retries, build, both dependency audits, Cargo
  formatting, and Cargo metadata. Its overall local result was **incomplete**
  as required because the worktree contained uncommitted changes and the local
  run had no installer or installed-UI workflow evidence. The installed-app UI
  journey also passed locally through Tauri WebDriver after silent install;
  that evidence does not establish hosted reliability or OS-level network
  disconnection. On commit
  `1b8cd71046f3e12686c287002e8bec935129e500`, before disabling hosted UI
  automation, exact-head
  [Linux CI](https://github.com/sid-cloud-hash/CaseForge/actions/runs/42214489436)
  passed and
  [Windows installer CI](https://github.com/sid-cloud-hash/CaseForge/actions/runs/42214489105)
  failed at W3C session creation after installer build, silent install,
  startup, and both driver installations succeeded. The WebDriver test does
  not emulate offline mode or prove OS-level disconnection. Do not treat the
  installer bootstrapper as offline-capable.
- **Decision:** Hosted installed-UI automation is unverified and remains a
  local/manual check. Keep its missing status visible in the quality report;
  do not represent the Windows gate as fully passing or weaken completeness
  semantics.
- **Next opportunity:** Owner-run OS-disconnected offline export, visual and
  screen-reader review, and practitioner review remain manual gates.

## Voluntary learner and instructor feedback

Use the separate [feedback protocol](LEARNER_FEEDBACK_PROTOCOL.md). The app
does not add analytics, forms, session replay, or automatic transmission.
Feedback is gathered only through an explicitly voluntary, consent-based
session outside the application. Do not collect reports, answers, personal
information, credentials, or private investigation notes.
