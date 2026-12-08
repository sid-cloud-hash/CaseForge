# CaseForge

**Calibrate your judgement against AI triage: accept what the evidence supports, challenge what it doesn't.**

CaseForge is an evidence-first SOC investigation practice exercise. You read a simulated AI triage summary, check each of its claims against synthetic incident evidence, and decide whether the evidence supports it, contradicts it, or leaves it not established. Feedback explains each expected decision with exact evidence IDs, and you write and export an investigation report locally.

> **Current status:** One synthetic, formative case (CF-001) is implemented. Its AI triage text is prewritten and simulated; no live AI model writes, grades, or reviews anything. The case and its answer key are a draft pending independent SOC practitioner review. CaseForge does not award certification or demonstrate job readiness.

## Approved product direction

The MVP is one formative, synthetic SOC investigation: inspect evidence, assess claims, receive transparent evidence-linked feedback, and write/export a report locally. Expected answers are inspectable by design; the exercise is not a secure exam or professional certification.

The MVP has no backend, Worker, database, authentication, cloud-saved learner data, payments, analytics, live AI provider, or real security telemetry.

## Technology

- React + Vite + TypeScript in strict mode.
- ESLint and Prettier.
- Vitest, React Testing Library, and user-event for unit/component tests.
- Playwright Chromium for browser smoke tests.
- GitHub Actions for checks on pull requests and pushes to main.
- Static Cloudflare Pages hosting is the planned deployment target; this repository does not configure deployment.
- Optional Windows x64 desktop distribution through Tauri 2 and an unsigned NSIS installer artifact.

## Requirements

- Node.js 24
- npm 11

## Development

```sh
npm ci
npm run dev
```

The Vite development server prints its local URL when ready.

## Checks

```sh
npm run format:check
npm run lint
npm run typecheck
npm run test
npx playwright install chromium
npm run test:e2e
npm run build
```

Playwright's browser installation is a one-time local setup. CI installs Chromium and its Linux system dependencies with `npx playwright install --with-deps chromium`.

Run the complete evidence-driven evaluation and generate JSON and Markdown reports:

```sh
npm run quality:report
```

The report runner repeats the required checks, including dependency audits,
accessibility scans, Cargo formatting/metadata checks, and the production
build. Each run writes `quality-report.json` and `quality-report.md` under a
unique `artifacts/quality/` directory; generated files are ignored by Git.
CI uploads these reports. A Windows installer is measured only when the
current workflow explicitly supplies the artifact it just built; no historical
installer is substituted. See
[docs/QUALITY_IMPROVEMENT.md](docs/QUALITY_IMPROVEMENT.md) for the scorecard,
baseline method, improvement ledger, and limitations, and
[docs/LEARNER_FEEDBACK_PROTOCOL.md](docs/LEARNER_FEEDBACK_PROTOCOL.md) for
voluntary human feedback guidance.

To format changed files, run `npx prettier --write <paths>`. To start Vitest in watch mode, run `npm run test:watch`. To serve the built site locally, run `npm run preview`.

## Windows desktop build

The desktop shell reuses the same application and bundled frontend; it does not add a backend or transmit learner data. On Windows, install the Microsoft C++ Build Tools and WebView2 runtime, then install Rust with rustup; the repository's `rust-toolchain.toml` pins Rust 1.98.1 and the x64 MSVC target. Use `npm run desktop:dev` for development or `npm run desktop:build` to create the x64 NSIS installer. The build targets Windows only. See the [Tauri Windows prerequisites](https://v2.tauri.app/start/prerequisites/) for the native requirements.

The Windows installer is unsigned and retained as a CI artifact for review (built from `main` only, named with the commit SHA); it is not a public release. The installer uses Tauri's WebView2 bootstrapper: installation needs an internet connection if the Microsoft WebView2 runtime is not already present. The installed application bundles its frontend locally, but manual offline-use verification remains outstanding.

## Project structure

- `src/App.tsx` — accessible application overview and learner entry.
- `src/cases/case-001/` — synthetic case evidence, claims, answer key, and grading logic.
- `src/features/investigation/` — evidence explorer, claim review, feedback, and report workflow.
- `src/styles/` — design tokens and global responsive styles.
- `src/test/` — shared test setup.
- `src-tauri/` — minimal Tauri desktop shell, Windows bundle configuration, and Cargo lockfile.
- `tests/e2e/` — Playwright browser smoke tests.
- `docs/` — product, architecture, security, content, and quality guidance.
- `.github/workflows/ci.yml` — continuous integration; no deployment step.
- `.github/workflows/windows-installer.yml` — Windows installer build and CI artifact; no release or deployment step.

## Development collaboration

The repeatable ChatGPT + GitHub Copilot workflow, responsibilities, review gates, and limitations are documented in [docs/DEVELOPMENT_LOOP.md](docs/DEVELOPMENT_LOOP.md).

## Working principles

- Use synthetic case data only; never commit secrets or real incident data.
- Treat user-entered content as untrusted and render it safely.
- Learner answers, notes, scores, and report text must remain local and must not be persisted or transmitted.
- Clearly distinguish implemented functionality from planned roadmap work.
- Independent SOC practitioner review is required before commercial release.

## Product boundary

CaseForge is an independent educational practice product. It is not a live SOC, SIEM, threat-intelligence service, professional certification, employment guarantee, or substitute for supervised hands-on experience.
