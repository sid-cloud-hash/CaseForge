# CaseForge

**Evidence-first SOC investigation practice.**

CaseForge is an educational practice product for learning to evaluate incident claims against synthetic evidence, separate recorded facts from assumptions, and communicate defensible conclusions.

> **Current status:** The first interactive investigation is implemented in the development branch. Case CF-001 is a draft pending independent SOC practitioner review; the product is not yet publicly released.

## What works in the current MVP

- Search and filter 14 synthetic identity/SaaS evidence records.
- Inspect each record's source, actor, target, outcome, and explicit limitations.
- Evaluate five simulated AI triage claims as supported, contradicted, or not established.
- Receive deterministic local scoring and evidence-linked explanations.
- Write an investigation report with assessment, confidence, findings, evidence references, next steps, and limitations.
- Download a Markdown report locally.

The exercise is formative practice. The client-side answer key is inspectable by design; this is not a secure exam, certification, or measure of professional competence.

## Privacy and product boundaries

The MVP has no backend, Worker, database, authentication, cloud-saved learner data, payments, analytics, live AI provider, or real security telemetry. Learner answers and report text remain in the browser session and are not uploaded or persisted by CaseForge.

All case people, organisations, systems, identifiers, and records are fictional. The triage statement is prewritten and labelled simulated; no live AI model generated it.

## Technology

- React + Vite + TypeScript in strict mode.
- ESLint and Prettier.
- Vitest, React Testing Library, and user-event for unit/component tests.
- Playwright Chromium for browser end-to-end tests.
- GitHub Actions for checks on pull requests and pushes to `main`.
- Static Cloudflare Pages hosting is the planned deployment target; this repository does not configure production deployment.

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

To format changed files, run `npx prettier --write <paths>`. To start Vitest in watch mode, run `npm run test:watch`. To serve the built site locally, run `npm run preview`.

## Project structure

- `src/cases/case-001/` — versioned synthetic case evidence, claims, answer key, grading, and integrity tests.
- `src/features/investigation/` — evidence explorer, claim audit, report builder, and report utilities.
- `src/styles/` — design tokens and global styles.
- `src/test/` — shared test setup.
- `tests/e2e/` — Playwright learner-flow tests.
- `docs/` — product, architecture, security, content, and quality guidance.
- `.github/workflows/ci.yml` — continuous integration; no deployment step.

## Quality and release requirements

- Use synthetic case data only; never commit secrets or real incident data.
- Treat user-entered content as untrusted and render it as text.
- Learner answers, notes, scores, and report text must remain local and must not be persisted or transmitted.
- Do not claim the client-side answer key is hidden or secure.
- Case CF-001 must be independently reproduced and reviewed by a qualified SOC practitioner before it is marketed as professionally validated training.
- No feature is complete until its behaviour, accessibility, security, and tests have been reviewed.

## Product boundary

CaseForge is an independent educational practice product. It is not a live SOC, SIEM, threat-intelligence service, professional certification, employment guarantee, or substitute for supervised hands-on experience.
