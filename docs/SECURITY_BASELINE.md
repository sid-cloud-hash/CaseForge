# CaseForge — Security Baseline

**Status:** Initial baseline; update after architecture selection and threat modelling.

## Data classification
- Public: approved product copy and released synthetic case packs.
- Internal: unreleased case drafts, answer keys, architecture notes, and development issues.
- Secret: credentials, API keys, signing keys, access tokens. Secrets must never be committed.

## Initial privacy posture
- The MVP should not require accounts or collect personal data to complete the free investigation.
- Do not add analytics, session replay, advertising pixels, or third-party AI requests without explicit approval and a documented purpose.
- Use synthetic learner fixtures during development and tests.
- Explain clearly what is stored, where it is stored, and how it can be deleted before introducing persistence.

## Application controls
- Treat all learner input, imported files, and external content as untrusted.
- Render user content as text by default. Do not use unsafe HTML injection.
- Validate inputs at trust boundaries and enforce sensible size/type limits.
- Keep secrets and privileged keys on the server side only.
- Use least-privilege access for database, storage, and deployment credentials.
- Apply authorization checks on the server for every protected object/action.
- If Supabase is selected, enable Row Level Security on every exposed table and write ownership-aware policies. Never expose a service-role key in browser code.
- Protect report/file export against unsafe filenames, content injection, and unexpectedly large inputs.
- Pin dependency versions, commit lockfiles, and review dependency changes.
- Keep production error output free of secrets and sensitive learner data.

## AI and prompt-injection boundary
- The first MVP uses deterministic educational feedback, not a live model.
- If live AI is introduced later, treat model output as untrusted and never let it determine scores or authoritative incident facts without deterministic validation and reviewed policy.
- Do not place privileged secrets in prompts or client-visible context.
- Keep tool permissions and agent access scoped to the minimum required.

## Required checks before production
- Dependency and secret scan.
- Static analysis and code review.
- Authorization/RLS tests if a backend exists.
- Input/output encoding tests.
- Report export and upload boundary tests.
- Privacy/data-retention review.
- Backup/recovery and operational incident plan for persistent user data.
