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

Tracked layout on the integration branch at `52e4b9e` (from `git ls-files`; root dotfiles and generated or ignored directories omitted):

```text
.
├── .github/
│   ├── copilot-instructions.md
│   ├── dependabot.yml
│   ├── pull_request_template.md
│   └── workflows/
│       ├── cargo-audit.yml
│       ├── ci.yml
│       └── windows-installer.yml
├── docs/                      # product, architecture, content, security, quality, roadmap
│   └── cases/
│       └── CF-002-design.md   # draft Case 002 design, pending practitioner review
├── public/
│   └── _headers               # Cloudflare Pages security headers (Report-Only CSP)
├── scripts/
│   ├── quality-report.mjs
│   └── quality-report.test.mjs
├── src/
│   ├── App.tsx
│   ├── App.test.tsx
│   ├── main.tsx
│   ├── cases/
│   │   ├── index.ts           # case registry
│   │   ├── registry.test.ts
│   │   ├── types.ts           # CasePackage, AnswerKey and grading types
│   │   └── case-001/
│   │       ├── answer-key.ts  # instructor answer key, apart from learner-facing content
│   │       ├── case.ts        # learner-facing evidence, claims and simulated triage summary
│   │       ├── case.test.ts
│   │       └── index.ts
│   ├── features/
│   │   └── investigation/
│   │       ├── ClaimReview.tsx
│   │       ├── EvidenceExplorer.tsx
│   │       ├── Investigation.tsx
│   │       ├── Investigation.test.tsx
│   │       ├── ReportBuilder.tsx
│   │       ├── ResultsView.tsx
│   │       └── investigation.css
│   ├── lib/
│   │   ├── decisions.ts
│   │   ├── validate-case.ts
│   │   ├── validate-case.test.ts
│   │   ├── grading/
│   │   │   ├── grade.ts
│   │   │   └── grade.test.ts
│   │   └── report/
│   │       ├── report.ts
│   │       ├── report.test.ts
│   │       └── __snapshots__/report.test.ts.snap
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
│       ├── helpers.ts
│       └── journey.spec.ts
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

Keep components cohesive and do not build abstraction for hypothetical future cases.

### Shared logic in `src/lib/`

Case-independent, pure modules that take the case as an argument:

- `grading/grade.ts`: `grade(claims, answerKey, scoring, decisions)` does deterministic exact-label grading. It throws if a claim has no answer-key entry. It returns a score only when every claim has a decision, and computes the maximum score from the claim count and `pointsPerClaim`.
- `report/report.ts`: `escapeMarkdown`, `safeFilename`, `downloadMarkdown` and `buildReportMarkdown`. The export shows each claim with the learner's decision, whether it matched, and the answer key labelled "Answer key (exercise)" (D1). `report.test.ts` holds golden snapshots of the CF-001 Markdown for an all-correct and a one-wrong submission (`__snapshots__/report.test.ts.snap`). An intended change to the export updates the snapshot in the same pull request.
- `decisions.ts`: the three decision options and their labels, shared by the UI and the report.
- `validate-case.ts`: the case linter `validateCase(casePackage, answerKey)`. Its rules are documented in [CASE_CONTENT_STANDARD.md](CASE_CONTENT_STANDARD.md#case-linter).

### Case registry

`src/cases/index.ts` exports `cases`, a list of `CaseEntry` records, and `defaultCase`. Each entry carries the case ID and title, a landing-page `domain` label, a `previewClaimId` for the quoted triage sentence, the case package and answer key, and `load()`. `src/cases/registry.test.ts` checks that each entry matches its package, that `load()` resolves the same module, and that every registered case passes `validateCase` with no errors.

Case modules are imported statically, and `load()` resolves the module that is already bundled. The landing page and the investigation render without a loading state, and one small case does not justify code splitting. See [ADR-010](ARCHITECTURE_DECISIONS.md#adr-010--static-case-registry-for-now). To move to lazy loading when bundle size justifies it:

1. remove the static import and make `load()` return `import('./case-NNN')`;
2. move the values the landing page reads from `casePackage` (title, preview sentence, evidence and claim counts, estimated minutes) into registry metadata, or render them after load;
3. render the investigation through `React.lazy`/`Suspense`.

Keeping both a static and a dynamic import of the same module makes Vite warn and still bundle it eagerly.

## 5. Case and assessment data

Represent cases as versioned typed data, separate from UI components. The types live in `src/cases/types.ts`. Each case is a folder under `src/cases/` with:

- `case.ts`, the learner-facing `CasePackage`: case ID, semantic version, title, difficulty, duration, status (`draft | reviewed | released`), `review` block (author date, reviewers, change history), learning objectives, fictional scenario, synthetic-data notice, the simulated triage summary, evidence, claims, evidence coverage, scoring rubric and provenance;
- `answer-key.ts`, the instructor `AnswerKey`: one entry per claim with the expected decision (supported, contradicted or not established), exact evidence IDs, rationale, limitation, why the other labels are weaker, `acceptableAlternatives` and an optional `failureMode`;
- `index.ts`, which re-exports both as `casePackage` and `answerKey` for the registry.

The answer key is kept in a separate file so that learner-facing content and instructor content are reviewed apart. It is still bundled into the client and is inspectable by design (ADR-006); the split is not a confidentiality boundary.

Evidence records carry a stable ID, UTC ISO-8601 timestamp, source system, event type, actor, target, action, outcome, details and an explicit limitation. Each claim expresses one adjudicable proposition and may quote the exact `triageSentence` it tests.

Integrity is enforced by type definitions plus the case linter (`src/lib/validate-case.ts`), run over every registered case in `src/cases/registry.test.ts`, and by per-case tests such as `src/cases/case-001/case.test.ts`. There is no runtime schema validator. Every evidence reference must resolve, timestamps must be strictly increasing UTC, and compound claims should be split. The full schema and linter rules are in [CASE_CONTENT_STANDARD.md](CASE_CONTENT_STANDARD.md).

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

GitHub Actions workflows in `.github/workflows/`:

- **`ci.yml`** (Linux, every pull request and push to `main`): runs `npm run quality:report` (`scripts/quality-report.mjs`) and uploads `artifacts/quality/` as the `caseforge-quality-report` artifact. The quality report runs `npm ci`, format check, lint, type-check, unit tests, a Playwright Chromium install, the Playwright E2E suite, the production build, `npm audit` and `npm audit --omit=dev`, `cargo fmt --check` and `cargo metadata --locked` for `src-tauri`.
- **E2E** runs against `vite preview` of the built `dist`: `playwright.config.ts` starts `npm run build && npm run preview` on `127.0.0.1:4173`, not the dev server.
- **`windows-installer.yml`** (Windows): on pull requests it runs only when `src-tauri/**`, `package.json`, `package-lock.json` or the workflow change. It also runs on every push to `main` and on `workflow_dispatch`. It builds and smoke-tests the unsigned NSIS installer. The installer artifact (`CaseForge-Setup-x64-<sha>`) is uploaded only from pushes to `main`.
- **`cargo-audit.yml`** (Linux): runs a pinned `cargo audit` for `src-tauri` weekly (Monday 05:17 UTC), on `workflow_dispatch`, and on pull requests and pushes to `main` that change `src-tauri/**` or the workflow.
- **Dependabot** (`.github/dependabot.yml`): weekly update checks for npm, cargo (`/src-tauri`) and GitHub Actions. Actions are referenced by version tag, not pinned to commit SHAs (roadmap P0-2 is blocked); Dependabot is the interim mitigation.

Do not create a second CI deployment path; Cloudflare handles Pages deployment. Avoid secrets in CI unless a future test genuinely requires them. GitHub Free currently lists 2,000 Actions minutes/month for private repositories; keep jobs efficient and monitor usage.

### Security headers

`public/_headers` applies Cloudflare Pages headers to every path: a `Content-Security-Policy-Report-Only` policy (`default-src 'none'` with same-origin scripts, styles, images, fonts and connections, `data:` images, and no framing, forms, objects or base URI), plus `X-Content-Type-Options`, `Referrer-Policy: no-referrer`, `Permissions-Policy`, `Cross-Origin-Opener-Policy` and `X-Frame-Options: DENY`. The CSP is Report-Only until it has been checked against a deployed build.

### Launch checklist

- [ ] Verify the Report-Only CSP on a deployed Cloudflare Pages preview: the full journey, including report export, runs with no CSP violation reports in the browser console.
- [ ] Then switch the header to enforcing `Content-Security-Policy` in `public/_headers`, and re-check the preview.
- [ ] Confirm Cloudflare Web Analytics is OFF for the Pages project. AGENTS.md forbids analytics and third-party scripts.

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
