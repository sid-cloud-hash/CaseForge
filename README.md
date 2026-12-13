# CaseForge

**Evidence-first SOC investigation practice.** Learners check confident AI triage claims against synthetic incident evidence, cite the records that prove or disprove each claim, and write a defensible report.

CaseForge runs entirely in the browser (and as an optional Windows desktop app). It has no backend, no account and no analytics: learner work never leaves the device.

> **Status:** v0.2.0, a complete four-case pilot. Every case is synthetic and is a draft until an independent SOC practitioner reviews it. See [Known limitations](#known-limitations).

![CaseForge overview](docs/images/overview.png)

## Why it exists

Security teams increasingly receive triage summaries written by AI tools. They sound certain, but are they right? Training material rarely asks learners to prove a claim from the evidence, to say when the evidence is missing, or to separate what was observed from what was inferred. CaseForge practises exactly that.

## What a learner does

1. Pick a case from the library (search by keyword, domain or progress).
2. Read the briefing and the AI-written triage claims.
3. Inspect and filter the evidence pack: sign-in logs, mail headers, process trees, agent tool traces.
4. Mark each claim **supported**, **contradicted** or **not established**, and cite the evidence records behind the decision.
5. Get transparent, per-claim feedback: the label and the citations are scored separately, and the rationale shows which records mattered and why.
6. Write the investigation report and export it as Markdown or print it to PDF.

## The cases

| Case   | Title                              | Domain                   | Level        |
| ------ | ---------------------------------- | ------------------------ | ------------ |
| CF-001 | Suspicious sign-in, confident AI   | Identity and SaaS        | Beginner     |
| CF-002 | Invoice lure, confident verdict    | Email and endpoint       | Intermediate |
| CF-003 | Encoded command, assumed intrusion | Endpoint                 | Intermediate |
| CF-004 | The agent's closed ticket          | Cloud and AI agent audit | Advanced     |

Each case ships with an answer key (expected label, exact evidence references, rationale and limitations per claim) and a downloadable instructor rubric for debriefs. Case content rules are in [docs/CASE_CONTENT_STANDARD.md](docs/CASE_CONTENT_STANDARD.md).

## Features

- Case library with search, domain filter, per-case progress and score.
- Evidence explorer with source filters and record-level detail.
- Claim review with per-claim evidence citation and an explained label-and-citation rubric.
- Deterministic report checks before export; Markdown export and print-to-PDF.
- Instructor rubric download per case, matched to the case version.
- Local progress: decisions and citations are kept in the browser; saving report drafts is opt-in, and progress can be exported to a file and imported in another browser. One control deletes everything.
- Keyboard operation, visible focus, reduced-motion support and automated axe accessibility checks.
- Optional Windows x64 desktop app built with Tauri 2.

## Screenshots

These show the original CF-001 workflow; the current layout adds the case library.

![Evidence explorer](docs/images/evidence-explorer.png)
![Claim audit](docs/images/claim-audit.png)

## Run it

Requirements: Node.js 24 and npm 11.

```sh
npm ci
npm run dev
```

Open the local URL that Vite prints. A guided five-minute demo script is in [docs/DEMO_GUIDE.md](docs/DEMO_GUIDE.md).

To build the static site, run `npm run build` and serve `dist/` with any static host (`npm run preview` serves it locally).

## Engineering and quality

- **Stack:** React 19, Vite, TypeScript (strict), plain CSS with design tokens. No UI framework and no runtime dependencies beyond React.
- **Tests:** Vitest and React Testing Library for units and components, Playwright for browser journeys, axe-core for accessibility.
- **Quality report:** `npm run quality:report` runs every check (format, lint, typecheck, tests, E2E, accessibility, npm and Cargo audits, Cargo format and metadata, production build) and writes a JSON and Markdown scorecard. CI uploads it on every pull request. Method and history: [docs/QUALITY_IMPROVEMENT.md](docs/QUALITY_IMPROVEMENT.md).
- **Supply chain:** GitHub Actions pinned to commit SHAs, `npm audit` and `cargo audit` in CI, exact dependency versions.
- **Security headers:** a strict Content-Security-Policy for the web build (`public/_headers`) and the desktop shell. Learner text is treated as untrusted and rendered without HTML injection; exported Markdown is escaped and stripped of bidirectional and zero-width control characters.
- **Windows installer:** CI builds an NSIS installer, installs it silently and checks that the app starts and shuts down cleanly. See [Windows desktop app](#windows-desktop-app) for what is and isn't verified.

```sh
npm run format:check
npm run lint
npm run typecheck
npm run test
npx playwright install chromium   # one-time
npm run test:e2e
npm run build
```

## Windows desktop app

The desktop shell reuses the same bundled frontend and adds no backend. On Windows, install the Microsoft C++ Build Tools, the WebView2 runtime and Rust (the repository pins Rust 1.98.1), then run `npm run desktop:dev` or `npm run desktop:build` for the x64 NSIS installer. See the [Tauri Windows prerequisites](https://v2.tauri.app/start/prerequisites/).

The installer is unsigned, so Windows SmartScreen will warn on first run. It uses Tauri's WebView2 bootstrapper, so the first install may need an internet connection.

The automated installed-app UI journey does not run on GitHub-hosted Windows runners: EdgeDriver fails to create a WebDriver session (`DevToolsActivePort file doesn't exist`) even with matching WebView2 and EdgeDriver versions, and the root cause is not established. CI therefore verifies install, start-up and clean shutdown only, and reports the UI journey as not run rather than passed. The full journey can be run locally with `npm run test:desktop-ui`; details are in [docs/WINDOWS_DESKTOP_VERIFICATION.md](docs/WINDOWS_DESKTOP_VERIFICATION.md).

## Project structure

- `src/cases/` — case types, the generic grader, and one folder per synthetic case.
- `src/features/library/` — case library, progress and instructor rubric.
- `src/features/investigation/` — evidence explorer, claim review, feedback, report, local attempt storage.
- `src-tauri/` — minimal Tauri desktop shell.
- `scripts/` — quality report and Windows desktop verification tooling.
- `tests/e2e/` — Playwright journeys and accessibility checks.
- `docs/` — product brief, architecture and decisions, security baseline, content standard, quality gates, release checklist.

## Design principles

- Synthetic data only. No real telemetry, credentials, personal data or live targets.
- Prewritten AI triage text is labelled as such; it is never presented as live model output.
- Scoring is explained. Answers are inspectable by design: this is practice, not a secure exam or a certification.
- Learner answers, notes, scores and report text stay on the device and are never transmitted.
- Implemented features and roadmap ideas are kept clearly apart.

## Known limitations

- Four draft cases; none has had independent SOC practitioner review yet.
- Answer keys are inspectable in the browser by design.
- No accounts, cloud sync, payments, analytics or live AI provider.
- The Windows installer is unsigned, and the installed-app UI journey is not automated in hosted CI (see above).
- Manual screen-reader testing is still outstanding.

## How it was built

CaseForge was designed and built by [sid-cloud-hash](https://github.com/sid-cloud-hash) with AI coding assistants (ChatGPT, GitHub Copilot and Claude) under a documented review loop: every change goes through a pull request and the quality report. See [docs/DEVELOPMENT_LOOP.md](docs/DEVELOPMENT_LOOP.md) and [docs/ARCHITECTURE_DECISIONS.md](docs/ARCHITECTURE_DECISIONS.md).

## Licence

- **Code:** MIT License, see [LICENSE](LICENSE).
- **Case content** (the four case packages, their answer keys, review records and generated instructor rubrics): [CC BY-NC 4.0](LICENSE-CASES.md). You can use and adapt the cases for study, teaching and research with credit; commercial use needs permission.

## Product boundary

CaseForge is an independent educational practice product. It is not a live SOC, SIEM, threat-intelligence service, professional certification, employment guarantee, or a substitute for supervised hands-on experience.
