# Phase 5 — Technical, Accessibility, Security, Content, and Usability QA

> **Integration checkpoint, 8 December 2026 (branch `claude/confident-clarke-vpl866`, after ROADMAP Phases 0–3).** Run locally in the cloud container: `npm run format:check`, `npm run lint`, `npm run typecheck` and `npm run build` pass. `npm test` passes 110 tests in 9 files. The full Playwright suite runs against `vite preview` of the built app and passes 34 tests, in two consecutive runs; in this container it needed an `executablePath` override to the cached Chromium headless shell. `npm audit` and `npm audit --omit=dev` both report 0 vulnerabilities, after the `minimatch` override was raised to 11.0.10 and `cross-spawn` was overridden to 7.1.1. Not run: `npm run quality:report`, because it installs Playwright browsers; the Windows installer build; `cargo audit`; screen readers; Firefox and WebKit. The Phase 5 record below is kept as it was written and is superseded wherever it conflicts with this checkpoint.

**Issue:** [#5](https://github.com/sid-cloud-hash/CaseForge/issues/5)

**Base:** `origin/main` at `19c9f7fba9f09432157aa3d2046267dff236ab75`

**Branch:** `phase-5-quality-assurance`

**Disposition:** Automated QA and the in-scope corrections are complete. Local checks and the initial PR-head CI run succeeded; human review remains pending. Any later commit must also pass CI on its exact head.

## Findings

### Medium — Learner text could inject Markdown block structure

- **Component:** `src/features/investigation/Investigation.tsx`, `escapeMarkdown`.
- **Reproduction:** Enter multiple lines in “Findings and rationale”, including `## CONFIRMED EXFILTRATION`, `- 423 records transferred`, `1. Fabricated evidence`, `---`, `===`, or a line indented by four spaces, then inspect the exported Markdown.
- **Impact:** Inline Markdown and HTML delimiters were escaped, but block markers and indentation were not. A generated report could therefore render learner text as a heading, list, thematic break, setext heading, or code block, visually separating it from the surrounding analyst-authored report structure.
- **Correction:** Escape line-leading block markers, encode leading indentation, and encode ampersands before introducing safe entities. The browser continues to render the preview as text; report data remains local.
- **Status:** Fixed.
- **Verification:** The keyboard-only E2E journey now exercises the above payload and asserts the resulting exported Markdown keeps those markers literal. It also checks the fixed case-derived filename and verifies the created object URL is revoked. `npm run test:e2e` passes all 8 Chromium tests.

### Moderate — Vulnerable `minimatch` in development tooling

- **Component:** Transitive dependency of ESLint and `typescript-eslint`; GHSA-g3hv-75wg-m249.
- **Impact:** The advisory describes CPU and memory amplification from attacker-controlled glob patterns at optimization level 2. The dependency is not shipped in the production bundle and no learner-controlled glob pattern is passed to it in the application. The issue still warranted remediation in the development toolchain.
- **Correction:** Added a root npm override pinning `minimatch` to patched `11.0.1` and regenerated `package-lock.json`. The patched release retains the installed version's Node engine range and dual ESM/CommonJS entry points. No application runtime dependency changed.
- **Status:** Fixed.
- **Verification:** `npm ci` resolves `minimatch@11.0.1`; both `npm audit` and `npm audit --omit=dev` report zero vulnerabilities.

No unresolved critical or high technical security finding was identified in the reviewed scope.

## Case and evidence integrity

The answer-key classifications and cited evidence were checked against the synthetic records:

- **CLM-01 — Supported:** `EVT-1041`.
- **CLM-02 — Contradicted:** `EVT-1045`.
- **CLM-03 — Not established:** `EVT-1047`, `EVT-1048`.
- **CLM-04 — Not established:** `EVT-1041`, `EVT-1044`.
- **CLM-05 — Not established:** `EVT-1049`, `EVT-1050`, `EVT-1051`.

The case distinguishes a recorded sign-in from human attribution, an authentication event from the nature of the factor approval, message activity from proof of delivery, an export job start from completion, and missing telemetry from proof that no transfer occurred. `CF-001` remains a draft pending independent review by a qualified SOC practitioner; this QA pass is not that review.

## Accessibility and usability evidence

- Chromium automation completes the learner journey with keyboard-only navigation, tests accessible control names and focus progression, and verifies the evidence-result status announcement.
- The full workflow is checked at 320 CSS pixels (a 400%-zoom-equivalent viewport relative to 1280 CSS pixels) without horizontal overflow. A second full-flow check at 640 CSS pixels (200%-zoom-equivalent) also passes. These are viewport/reflow checks, not a manual browser-zoom certification.
- Desktop, narrow/mobile, and dark-theme overview screenshots were visually reviewed in Chromium; no clipping or contrast issue was observed.
- Reduced-motion emulation verifies interactive transition duration is reduced to at most `0.01ms`.
- Automated contrast checks cover primary/accent controls and muted text on the tested surfaces in light and dark color schemes, with a minimum assertion of 4.5:1.
- An actual screen-reader session was not performed. No WCAG conformance claim is made.

## Security and privacy evidence

- The keyboard E2E journey observes no requests to external origins and verifies empty local storage, session storage, and cookies after report download.
- The report is generated and downloaded in the browser; this change adds no backend, telemetry, account service, remote AI, analytics, or learner-data persistence.
- Production and full npm audits report zero vulnerabilities after the lockfile update.

## Checks

All commands below were run after a clean dependency install on the final local working tree:

| Command                | Result                                           |
| ---------------------- | ------------------------------------------------ |
| `npm ci`               | Passed; 239 packages added, zero vulnerabilities |
| `npm run format:check` | Passed                                           |
| `npm run lint`         | Passed                                           |
| `npm run typecheck`    | Passed                                           |
| `npm run test`         | Passed; 3 files, 19 tests                        |
| `npm run test:e2e`     | Passed; 8 Chromium tests                         |
| `npm run build`        | Passed; Vite 8.3.5 production build              |
| `npm audit`            | Passed; zero vulnerabilities                     |
| `npm audit --omit=dev` | Passed; zero vulnerabilities                     |

Production build output:

- HTML: 0.65 kB (0.38 kB gzip)
- CSS: 32.20 kB (6.32 kB gzip)
- JavaScript: 266.06 kB (81.22 kB gzip)

## Remaining limitations and handoff

- A qualified SOC practitioner must independently reproduce and review the case and answer key before commercial use.
- Screen-reader behavior, Firefox/WebKit, and real-device testing remain unverified.
- GitHub Actions run [41211324159](https://github.com/sid-cloud-hash/CaseForge/actions/runs/41211324159) passed on initial PR commit `54488b6c676f71169a1a154059283ecaa45a348e`. Every subsequent PR head must also pass CI before merge.
- ADR-008 records the owner-directed Tauri 2 Windows installer as a separate follow-up after this QA PR is reviewed and merged. The selected initial NSIS mode uses Tauri's small WebView2 download bootstrapper and therefore needs network access if WebView2 is absent. Tauri documents an offline installer option adding approximately 127 MB. No installer was built or distributed in this QA phase.
- No production deployment was performed.
