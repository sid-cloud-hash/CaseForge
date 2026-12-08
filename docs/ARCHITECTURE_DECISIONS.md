# CaseForge — Architecture Decision Register

**Status:** Initial MVP architecture approved on 30 October 2026. Revisit only when validated requirements justify a material change. Amended on 8 December 2026 (ADR-001, ADR-006, ADR-008, and ADR-010 added) after the product owner approved [ROADMAP.md](ROADMAP.md).

## Owner decisions 2026-12-08

The product owner approved decisions D1–D10 of [ROADMAP.md](ROADMAP.md) exactly as recommended there. Approval is of the decision; each item is implemented only when its pull request is reviewed and merged.

- **D1 — Exported report:** keep the answer-key rationale for now, labelled "Answer key (exercise)" with expected versus learner decision. Later, capture the learner's own citations.
- **D2 — Report fields:** replace prefilled report text with neutral placeholder prompts.
- **D3 — Hash step URLs:** approved after the Phase 2 refactor; see the ADR-001 amendment.
- **D4 — Tauri/Windows wrapper:** keep for now with path-filtered CI; decide by the end of Q1 2027; see the ADR-008 amendment.
- **D5 — CF-001 claims frozen** until independent practitioner review. New AI failure modes go into Case 002 and later.
- **D6 — Independent SOC practitioner review of CF-001:** commission it and find a reviewer.
- **D7 — Repository security:** enable GitHub secret scanning with push protection; add Dependabot.
- **D8 — Positioning:** "Calibrate your judgement against AI triage: accept what the evidence supports, challenge what it doesn't."
- **D9 — Live or on-device AI** (for example Chrome Prompt API or WebLLM): research only, not on the two-quarter roadmap. ADR-005 is unchanged.
- **D10 — Paid packs and B2B drills:** hypotheses to validate in interviews, not things to build. ADR-002 and ADR-004 are unchanged.

### Notes on AI scope

- **ADR-009 required before any authoring-side LLM use.** Offline LLM-assisted case drafting or answer-key red-teaming (roadmap AI-7/AI-8) must not start until a new ADR-009 is written and approved. It must cover human review of every output, an evaluation harness, and the rule that model output never becomes evidence or scoring truth.
- **Live or on-device AI is research only (D9).** No learner-facing live model, on-device model, or remote model call may be added under ADR-005 as it stands.

## ADR-001 — Application framework and rendering

- **Status:** Accepted.
- **Decision:** React + Vite + TypeScript, with TypeScript strict mode.
- **Rationale:** The learner workflow has coordinated evidence filtering, claim choices, feedback, scoring, and report generation. React provides a maintainable component/state model without requiring server rendering.
- **Alternatives:** Plain HTML/CSS/JavaScript is viable for a brochure but becomes harder to structure and test as the workflow grows. Next.js adds server-rendering and framework complexity not justified by this no-account, single-case MVP.
- **Constraints:** One application; no client router until multiple genuine routes are required. Keep dependencies minimal, pinned, and committed with a lockfile.
- **Amendment (8 December 2026, D3):** Hash-based step URLs (for example `#/cases/CF-001/evidence`) are approved once the Phase 2 multi-case refactor has landed, so browser Back stays inside the app. The URL carries the step id only, as in the example, never learner answers, notes, scores, or answer-key data. This uses the platform hash and History APIs; it does not approve a router library.
- **Implementation note (8 December 2026, P3-3):** `src/lib/route.ts` parses `#/cases/<caseId>/<step>` using the internal step ids (`brief`, `evidence`, `claims`, `results`, `report`). `#method` and `#main-content` are in-page anchors, not routes, and malformed hashes are ignored. A deep link to a step that is not yet available falls back to the furthest available step, which after a reload is the brief, because nothing is persisted. A `hashchange` cannot be cancelled, so leaving the case through browser Back while work exists asks for confirmation. If the learner declines, the case URL is restored with `history.replaceState` and no new history entry is added.

## ADR-002 — Backend and persistence

- **Status:** Accepted — no backend/database for MVP.
- **Decision:** No Supabase, database, server API, Worker, authentication, cloud-saved progress, or persistent learner records in the first release.
- **Rationale:** The first experience is one free formative practice case. The browser can grade locally and generate/download a report without sending learner content anywhere.
- **Future trigger:** Reconsider a backend and Supabase only when a validated requirement needs accounts, cloud saves, protected paid entitlements, instructor access, or persistent records. Such a change requires an explicit data ownership, access control, retention, deletion, and backup design.

## ADR-003 — Hosting and deployment

- **Status:** Accepted for MVP, pending account connection and implementation verification.
- **Decision:** Cloudflare Pages with GitHub integration for static hosting. Use GitHub Actions for CI; Pages handles repository builds, pull-request previews, and deployment.
- **Build configuration:** Build command `npm run build`; output directory `dist`; production branch `main`.
- **Rationale:** The MVP is a static frontend with no backend API. Pages supports private GitHub repositories and preview deployments for branches/pull requests.
- **Constraints:** No Pages Functions/Workers in MVP. Add a custom domain only after the owner chooses and controls one. Verify current account terms, limits, and deployment behaviour before launch.
- **Alternatives:** GitHub Pages is a static alternative. Workers can be reconsidered if a real server-side requirement appears, but it is not needed for this case.

## ADR-004 — Payments and commercial delivery

- **Status:** Deferred.
- **Decision:** No checkout, subscriptions, paid access, or licence enforcement in the MVP.
- **Rationale:** First validate learner value, case quality, and willingness to pay. Compare payment processor and merchant-of-record options for an India-based seller before launch.
- **Constraint:** Do not display a working purchase action or imply planned content is available.

## ADR-005 — AI integration

- **Status:** Accepted — excluded from MVP.
- **Decision:** The first release uses deterministic educational feedback. Any triage draft is prewritten and clearly labelled as simulated; it is not generated by a live AI model.
- **Future trigger:** Live model integration requires separate cost, privacy, prompt-injection, evaluation, and safety review. Model output must not become authoritative incident evidence or scoring truth.

## ADR-006 — Answer key and grading

- **Status:** Accepted — transparent client-side grading.
- **Decision:** Include the first free case's expected labels, scoring logic, and feedback in the client application. Learner decisions are graded locally.
- **Rationale:** This is formative practice, not a secure exam. A public no-account grading endpoint that reveals feedback can be queried repeatedly; with five claims and three labels, exhaustive enumeration has only 3^5 = 243 combinations. A server-side grader would add operational complexity without delivering meaningful answer secrecy.
- **Transparency:** Do not claim the answer key is hidden, private, tamper-proof, or protected from source inspection. Explain that this is an open practice case.
- **Future trigger:** Paid or instructor-only answer keys require a separate authenticated entitlement and protected content delivery design. Do not use a public unauthenticated grader as a security boundary.
- **Amendment (8 December 2026):** Corrected the claim count. CF-001 has five claims (CLM-01 to CLM-05), not four, so the label space is 3^5 = 243, not 81. The conclusion is unchanged.
- **Amendment (8 December 2026, P3-1/P3-2):** Learner evidence citations and the "AI agreement" count are formative feedback only and do not change the score. Citations stay unscored until each claim has reviewed acceptable-alternative citations and a written, tested rubric; the answer key lists minimal citation sets, not the only defensible ones.

## ADR-007 — Testing and quality

- **Status:** Accepted.
- **Decision:** TypeScript strict mode; format/lint; unit and component tests; production build; a small critical-path E2E suite in CI; accessibility and security review; dependency and secret scanning.
- **Constraint:** Use actual package scripts and record command output. No skipped check may be described as passing. Do not declare WCAG conformance without manual review.

## ADR-008 — Windows desktop distribution

- **Status:** Accepted at product-owner direction on 31 October 2026; implementation is gated on completion and review of Phase 5.
- **Decision:** Add an optional Windows desktop distribution using Tauri 2 and its NSIS `CaseForge-Setup.exe` installer. Keep the existing React/Vite app and static Cloudflare Pages deployment as supported distribution targets.
- **Rationale:** A native wrapper can provide one Windows installer while reusing the existing local frontend. Tauri's official Windows installer supports NSIS setup executables and uses the system-managed WebView2 Evergreen runtime by default.
- **WebView2 trade-off:** Use the default `downloadBootstrapper` mode initially. The installer remains small, but needs an internet connection to install WebView2 on machines where the runtime is absent. Tauri documents an `offlineInstaller` option that adds approximately 127 MB to the installer; reconsider it only if offline installation is a validated requirement. Do not use a fixed bundled runtime without a separate security-update and size decision.
- **Security and privacy constraints:** Bundle frontend assets locally; keep grading and report generation in the frontend; do not add backend services, accounts, analytics, payments, live AI, cloud persistence, updater, or native filesystem/shell permissions. Add no Tauri plugin unless a documented product need requires it. Any capability must be minimal and reviewed.
- **Build and release:** Build the unsigned NSIS installer in Windows GitHub Actions and retain it as a CI artifact for review. Since 2026-12-08 the workflow runs on pull requests only when `src-tauri/**`, package files or the workflow change, and the artifact (`CaseForge-Setup-x64-<sha>`) is uploaded only from pushes to `main`. Do not publish or deploy it. Code signing and public distribution require a later owner-approved release decision.
- **Amendment (8 December 2026, D4):** The wrapper is kept for now. The Windows installer CI is path-filtered so it runs only when desktop-relevant files change, and the installer artifact is uploaded from pushes to `main` only (roadmap P0-3). A validation review by the end of Q1 2027 decides whether to keep it: if instructor interviews show no offline or install need, defer it. The current installer uses the WebView2 download bootstrapper, so it does not serve air-gapped labs.
- **Evidence:** [Tauri Windows installer documentation](https://v2.tauri.app/distribute/windows-installer/) describes the NSIS setup executable and WebView2 installation modes; [Tauri Windows prerequisites](https://v2.tauri.app/start/prerequisites/) lists Microsoft C++ Build Tools and WebView2 for Windows development.

## ADR-010 — Static case registry for now

- **Status:** Accepted, 8 December 2026 (roadmap P2-3).
- **Context:** Roadmap P2-3 proposed a registry in `src/cases/index.ts` with `load: () => import(...)`. CaseForge has one small case, and the landing page reads the case title, preview triage sentence, evidence and claim counts and estimated minutes from the case package.
- **Decision:** Import case modules statically. Each `CaseEntry` keeps `load()`, which resolves the already-bundled module, so callers and tests use the same interface a lazy registry would. The landing page and investigation render with no loading state.
- **Rationale:** Code splitting one small case adds a loading state, a `Suspense` boundary and error handling without a measured bundle-size need (ARCHITECTURE.md §9: split code only when measured bundle size justifies it). Keeping both a static and a dynamic import of the same module makes Vite warn and still bundles it eagerly, so it is one or the other.
- **Revisit when:** measured bundle size or the number of cases justifies splitting. Then make `load()` return `import('./case-NNN')`, move the landing-page values into registry metadata, and render the investigation through `React.lazy`/`Suspense` (see [ARCHITECTURE.md §4](ARCHITECTURE.md#case-registry)).
- **Note:** ADR-009 stays reserved for authoring-side LLM use (see "Notes on AI scope").
