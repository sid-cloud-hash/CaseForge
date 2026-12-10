# CaseForge — Security Baseline

**Status:** Initial baseline for the approved static, no-account MVP. Extend before introducing persistence, payments, analytics, or live AI.

## Data classification
- **Public:** approved product copy and released synthetic evidence, claims, answer labels, and formative feedback.
- **Internal:** unreleased case drafts, content-review notes, and architecture documentation.
- **Secret:** credentials, API keys, signing keys, access tokens. Secrets must never be committed or shipped to the browser.

## Initial privacy posture
- The MVP must not require accounts or collect learner names to complete the free investigation.
- Do not add analytics, session replay, advertising pixels, cookies for tracking, or third-party AI requests.
- Use synthetic fixtures during development and tests.
- Do not transmit learner submissions, free-form reasoning, reports, or scores. Local browser storage only, validated on load as untrusted input, with a delete control (ADR-009).
- Serve the static site with the Content Security Policy and headers in `public/_headers` (`connect-src 'none'`); keep it in step with the Tauri CSP.
- Generate reports and downloads locally in the browser.
- Clearly state that the practice case's feedback logic is part of the client application and is not intended to secure an examination.

## Application controls
- Treat all learner input and imported content as untrusted.
- Render user content as text by default. Do not use unsafe HTML injection.
- Validate input length and structure; use sensible bounds for text fields.
- Keep secrets out of source code, repository history, and browser bundles.
- Use least-privilege repository and deployment credentials.
- Protect report/file export against unsafe filenames, content injection, and unexpectedly large inputs.
- Pin dependency versions and commit lockfiles.
- Keep production error output free of secrets and sensitive learner data.
- Do not introduce a backend API, serverless function, database, or privileged server key in MVP.

## Answer-key threat model
The free formative case intentionally includes its expected labels and feedback in the client-side application. Anyone can inspect them. This is acceptable because the exercise is open practice, not a high-stakes test. Do not market the free case as an exam or imply its answer key is confidential.

If future paid or instructor-only content requires protection, design authentication, entitlement checks, server-side delivery/grading, abuse controls, privacy disclosures, and operational monitoring as a separate product phase. A public unauthenticated grader is not a meaningful secrecy boundary.

## AI and prompt-injection boundary
- The first MVP uses deterministic educational feedback, not a live model.
- Any triage text written as an AI output must be labelled as simulated/prewritten.
- If live AI is introduced later, treat model output as untrusted and never let it determine scores or authoritative incident facts without deterministic validation and reviewed policy.
- Do not place privileged secrets in prompts or client-visible context.
- Keep tool permissions and agent access scoped to the minimum required.

## Required checks before production
- Dependency and secret scan.
- Static analysis and code review.
- Input/output encoding and report-export tests.
- Verify there is no personal-data transmission or hidden analytics.
- Privacy/data-retention review.
- Independent case technical review and answer-key reproduction.
