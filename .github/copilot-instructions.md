# Copilot instructions for CaseForge

Before changing code, read /AGENTS.md and the relevant documents in /docs.

## Approved MVP architecture
- React + Vite + TypeScript, strict mode.
- Static deployment through Cloudflare Pages Git integration.
- GitHub Actions for CI checks.
- No backend API, Worker/Pages Function, database, Supabase, authentication, analytics, payment SDK, or live AI SDK in MVP.
- All practice cases are graded locally in the browser. Its answer logic is inspectable by design; do not claim answer secrecy.
- Learner notes, answers, scores, and report prose must stay in the browser and must never be transmitted. Saving them in browser local storage is allowed (ADR-009).
- Report export is generated locally as Markdown.
- Do not add a client router, global state library, or component framework without a concrete approved need.

## Product-specific guidance
- CaseForge is an evidence-first SOC investigation learning product, not a live SOC, SIEM, threat-intelligence feed, or certification service.
- Build only what is in the approved MVP scope. Mark unimplemented roadmap ideas as planned.
- Use synthetic fixtures exclusively. Preserve provenance, timestamps, evidence IDs, expected interpretations, and known limitations.
- Never represent a prewritten simulation as live AI output.
- Keep incident claims traceable to the evidence that supports, contradicts, or fails to establish them.
- Treat all text entered by learners as untrusted data. Use safe text rendering and context-appropriate escaping. Do not use dangerouslySetInnerHTML.
- Keep secrets out of source code and commits. Do not add secrets or external service credentials for MVP.
- Prefer small, reviewable changes. Do not reformat or rewrite unrelated files.
- Do not commit to main. Use a feature branch/worktree and open a pull request for review.
- Run the repository's actual checks and include their output/status in the handoff. Do not invent test results.
- Do not add dependencies until their purpose, maintenance status, license, bundle/runtime impact, and need have been considered.
- Provide accessible names, keyboard access, visible focus states, live feedback announcements, and responsive behaviour for new UI.
- Do not remove existing features or change product claims/pricing without documenting the reason and scope.

## Before implementation
For a task that changes multiple files:
1. Inspect existing code and docs.
2. Enter Plan mode and produce a concise implementation plan.
3. Identify data, security, privacy, and accessibility implications.
4. State acceptance criteria and exact test commands.
5. Follow the issue scope; do not combine later roadmap phases into the current task.

## Completion format
Summarise: objective, key changes, files, checks run/results, known limitations, and PR/branch details.
