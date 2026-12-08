# CaseForge — MVP Technical Architecture

**Status:** Approved initial architecture, 30 October 2026  
**Scope:** One free, formative investigation with local report export. No user accounts or persistent learner data.

## 1. Executive decision

Build a **React + Vite + TypeScript** single-page application and deploy it as a static site through **Cloudflare Pages Git integration**.

For the MVP:

- No Supabase, database, backend API, Worker, authentication, analytics, payment integration, live AI, or learner-data persistence.
- Include the first case's evidence, claim definitions, expected labels, rationale, and deterministic score logic in the versioned client application.
- Grade locally in the browser and explain this transparently. The free case is formative learning, not a secure examination.
- Build and export the analyst report locally as Markdown. Do not upload, store, or transmit learner notes.
- Use GitHub Actions for CI checks; use Cloudflare Pages Git integration for deployment and pull-request previews.

## 2. Why the grading Worker was removed from the proposed design

Copilot's proposal placed answer labels and feedback in a public server-side grader, with no authentication or learner identity.

That creates the appearance of a protected answer key without meaningful protection. A public endpoint that returns feedback can be queried repeatedly. For five claims with three possible labels each, the full label space is only 3^5 = 243 combinations. A motivated visitor can enumerate the answer key; IP rate limits add friction but do not create answer-key confidentiality.

For a single free formative case, the Worker adds another deployment target, request validation, CORS, error handling, operational monitoring, and privacy considerations without delivering a credible security boundary.

**Decision:** use client-side deterministic grading for the first free case. State clearly that the case is an open practice exercise and its feedback logic is inspectable. This is more honest, simpler, easier to test, available offline after load, and aligned with the no-account privacy posture.

**Future trigger:** if paid or instructor-only cases require confidential answer keys, design an authenticated entitlement-controlled delivery/grading service. Do not reuse the public no-auth grader pattern and label it secure.

## 3. Frontend stack

- React and React DOM.
- Vite for development and production builds.
- TypeScript with strict compiler settings.
- CSS Modules or small, well-organised global styles/design tokens; do not add a heavyweight UI kit unless a concrete accessibility/product need justifies it.
- Vitest for unit tests.
- React Testing Library and user-event for component interaction tests.
- Playwright for a small critical-path E2E suite in CI; keep local browser downloads optional because development hardware is limited.
- ESLint and Prettier with pinned dependencies and committed lockfile.

Avoid adding a client router until the MVP has multiple genuine routes. Avoid global state libraries for one investigation flow; use React state/hooks and small feature-level modules.

## 4. Project structure

Tracked layout on `main` at `febd6cb` (from `git ls-files`; root dotfiles and generated or ignored directories omitted):

```text
.
├── .github/
│   ├── copilot-instructions.md
│   ├── pull_request_template.md
│   └── workflows/
│       ├── ci.yml
│       └── windows-installer.yml
├── docs/                      # product, architecture, content, security, quality, roadmap
├── scripts/
│   ├── quality-report.mjs
│   └── quality-report.test.mjs
├── src/
│   ├── App.tsx
│   ├── App.test.tsx
│   ├── main.tsx
│   ├── cases/
│   │   └── case-001/
│   │       ├── case.ts        # evidence, claims, triage summary and answer key together
│   │       ├── case.test.ts
│   │       ├── grading.ts
│   │       └── types.ts
│   ├── features/
│   │   └── investigation/
│   │       ├── Investigation.tsx
│   │       ├── Investigation.test.tsx
│   │       └── investigation.css
│   ├── styles/
│   │   ├── global.css
│   │   └── tokens.css
│   └── test/
│       └── setup.ts
├── src-tauri/                 # Tauri 2 Windows shell (Cargo.toml, Cargo.lock, build.rs, tauri.conf.json, src/, icons/)
├── tests/
│   └── e2e/
│       ├── accessibility.spec.ts
│       ├── app-shell.spec.ts
│       └── helpers.ts
├── AGENTS.md
├── README.md
├── eslint.config.js
├── index.html
├── package.json
├── package-lock.json
├── playwright.config.ts
├── rust-toolchain.toml
├── tsconfig.json
└── vite.config.ts
```

The answer key currently lives in the same `case.ts` object as learner-facing data. Roadmap Phase 2 (P2-1 to P2-3) plans to split it into `answer-key.ts`, move grading and report helpers under `src/lib/`, and add a case registry; update this tree when that lands. Keep components cohesive and do not build abstraction for hypothetical future cases.

## 5. Case and assessment data

Represent cases as versioned typed data, separate from UI components.

A case package should define:

- case ID, semantic version, title, difficulty, duration, learning objectives, fictional context, synthetic-data notice, provenance, limitations;
- evidence records with stable ID, UTC ISO-8601 timestamp, source, event type, actor/target, outcome, concise details, and explicit limitations;
- triage claims that each express one adjudicable proposition;
- answer-key records mapping each claim to supported, contradicted, or not-established, exact evidence IDs, rationale, limitations, and acceptable alternatives;
- a transparent versioned scoring rubric.

Validate at runtime at import/test boundaries using a small schema validator only if justified; otherwise type definitions plus explicit integrity tests are acceptable. Every evidence reference must resolve. Timestamps and event chronology must be coherent. Compound claims should be split.

## 6. Learning experience

Required journey:

1. Overview and synthetic-data disclosure.
2. Case context, learning objectives, and task instructions.
3. Searchable/filterable evidence explorer with record details and stable evidence IDs.
4. Claim review with three choices: supported, contradicted, or not established.
5. Submission and transparent deterministic score/feedback.
6. Feedback that cites exact evidence IDs and explains uncertainty.
7. Report builder with summary, assessment, confidence, findings/citations, next steps, and limitations.
8. Local Markdown export.

The report should not imply that a practice score validates real analyst competence. There must be no live AI claim: label the triage summary as simulated/prewritten.

## 7. Hosting, CI, and release

### Hosting

Use Cloudflare Pages with GitHub integration:

- private GitHub repository is supported;
- configure build command `npm run build`;
- configure output directory `dist`;
- production branch is `main`;
- non-production branches and pull requests receive preview deployments;
- add a custom domain only after the owner chooses and controls one.

This is a static-only deployment. Do not add a Pages Function/Worker in MVP.

### Continuous integration

Use GitHub Actions on pull requests and pushes to main:

- install dependencies with `npm ci`;
- format check;
- lint;
- TypeScript type-check;
- unit/component tests;
- production build;
- run the critical Playwright flow in CI when stable.

Do not create a second CI deployment path; Cloudflare handles Pages deployment. Avoid secrets in CI unless a future test genuinely requires them. GitHub Free currently lists 2,000 Actions minutes/month for private repositories; keep jobs efficient and monitor usage.

### Release rules

- Feature branches and pull requests only; no direct app commits to main.
- Require a clean CI result and human review before merge.
- Preview deployment is for review; production deploy follows approved merge to main.
- Record a release note and known limitations.
- Never describe a preview deployment as production.

## 8. Security, privacy, and accessibility

- All data is fictional; do not ingest real company logs, credentials, or personal data.
- Client-side answer key is open and inspectable by design; the product is formative practice, not an exam.
- No accounts, cookies, analytics, trackers, remote AI calls, or server storage.
- React text rendering by default; do not use `dangerouslySetInnerHTML`.
- Use bounded text fields and safe Markdown/download filename handling.
- Provide semantic labels, keyboard navigation, focus visibility, status announcements, meaningful error states, sufficient contrast, responsive reflow, and reduced-motion handling.
- Target WCAG 2.2 AA-informed quality but do not claim conformance without manual review.

## 9. Performance and device constraints

Keep the build lightweight:

- avoid heavy component libraries and unnecessary state packages;
- avoid Docker, local databases, and multiple services;
- prefer short local commands and one development server;
- split code only when measured bundle size justifies it;
- use CI for heavier browser testing where possible.

## 10. Out of scope and future architecture triggers

Do not build now:

- authentication or learner profiles;
- cloud save/progress sync;
- payments/subscriptions/licence enforcement;
- private instructor answer keys;
- live AI/model selection;
- analytics/session replay;
- multiple paid cases or institution features.

Revisit architecture only when validated requirements justify these features. Authentication and protected content require an explicit entitlement model; analytics and payments require privacy/legal and commercial review; live AI requires prompt-injection, evaluation, privacy, and cost controls.

## 11. Acceptance

The architecture is considered implemented only when:

- a clean install works from the lockfile;
- format/lint/type-check/tests/build pass;
- the first investigation is operable on desktop and mobile;
- all case and answer references validate;
- report export is safe and correctly labelled synthetic;
- CI produces a preview for pull requests;
- no server secrets or real data are present;
- a qualified SOC practitioner independently reviews the case before commercial use.
