# CaseForge — Security Baseline

**Status:** Initial baseline for the approved no-account MVP. Extend this document before introducing persistence, payments, analytics, or live AI.

## Data classification
- **Public:** approved product copy and released synthetic evidence/claim wording.
- **Internal:** unreleased case drafts, answer-key sources, architecture notes, and development issues.
- **Secret:** credentials, API keys, signing keys, access tokens. Secrets must never be committed or shipped to the browser.

## Initial privacy posture
- The MVP must not require accounts or collect learner names to complete the free investigation.
- Do not add analytics, session replay, advertising pixels, or third-party AI requests.
- Use synthetic learner fixtures during development and tests.
- Do not persist learner submissions, free-form reasoning, reports, or scores.
- Explain before launch that the grading service processes a structured submission in memory. If IP-based rate limiting is enabled, disclose that the hosting provider may process the request IP for abuse prevention even though CaseForge does not retain it.

## Application controls
- Treat all learner input, imported files, and external content as untrusted.
- Render user content as text by default. Do not use unsafe HTML injection.
- Validate inputs at trust boundaries and enforce sensible size/type limits.
- Keep secrets and answer-key modules server-side only.
- Use least-privilege repository and deployment credentials.
- Restrict the grading endpoint to its intended HTTP methods, case IDs/versions, allowed decision labels, and valid evidence IDs.
- Use a strict environment-aware CORS origin allowlist. CORS is not authorization and does not stop direct API calls.
- Return controlled errors without stack traces, secrets, or learner-authored content.
- Do not send or accept free-form report prose in the grading request.
- Protect report/file export against unsafe filenames, content injection, and unexpectedly large inputs.
- Pin dependency versions and commit lockfiles.
- Keep production error output free of secrets and sensitive learner data.
- If Cloudflare Rate Limiting is used, treat its limits as approximate abuse friction, not strong authentication or a strict global security boundary.

## Answer-key threat model
The expected labels and rationales are not included in the frontend bundle. However, a public no-account grader that returns feedback is an answer oracle: users can submit combinations repeatedly and infer the key. This limitation is accepted only for a free formative learning exercise. It is not suitable for summative exams, certification, paid answer keys, or instructor-only materials. Stronger protection requires an explicit entitlement/access-control design and revised privacy/cost assumptions.

## AI and prompt-injection boundary
- The first MVP uses deterministic educational feedback, not a live model.
- If live AI is introduced later, treat model output as untrusted and never let it determine scores or authoritative incident facts without deterministic validation and reviewed policy.
- Do not place privileged secrets in prompts or client-visible context.
- Keep tool permissions and agent access scoped to the minimum required.

## Required checks before production
- Dependency and secret scan.
- Static analysis and code review.
- Test that the server-only answer-key source is absent from browser build assets.
- Grading request validation, CORS, error handling, and abuse-control tests.
- Input/output encoding and report-export tests.
- Privacy/data-retention review.
- Backup/recovery and operational incident plan if persistent user data is introduced.
