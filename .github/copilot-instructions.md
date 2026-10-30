# Copilot instructions for CaseForge

Before changing code, read `/AGENTS.md` and the relevant product documents in `/docs`.

## Project-specific guidance
- CaseForge is an evidence-first SOC investigation learning product, not a live SOC, SIEM, threat-intelligence feed, or certification service.
- Build only what is in the approved MVP scope. Mark unimplemented roadmap ideas as planned.
- Do not connect a real AI provider, payment processor, analytics provider, or production database unless the product owner has approved the design and the relevant security/privacy requirements.
- Use synthetic fixtures exclusively. Preserve provenance, timestamps, evidence IDs, expected interpretations, and known limitations.
- Never represent a prewritten simulation as live AI output.
- Keep incident claims traceable to the evidence that supports, contradicts, or fails to establish them.
- Treat all text entered by learners as untrusted data. Use safe text rendering and context-appropriate escaping.
- Keep secrets out of source code and commits. Use environment variables and documented examples with placeholders only.
- Prefer small, reviewable changes. Do not reformat or rewrite unrelated files.
- Do not commit to `main`. Use a feature branch/worktree and open a pull request for review.
- Run the repository's actual checks and include their output/status in the handoff. Do not invent test results.
- Do not add dependencies until their purpose, maintenance status, bundle/runtime impact, and licensing have been considered.
- Provide accessible names, keyboard access, visible focus states, and responsive behaviour for new UI.
- Do not remove existing features or change product claims/pricing without documenting the reason and scope.

## Before implementation
For a task that changes multiple files or affects architecture:
1. Inspect existing code and docs.
2. Enter Plan mode and produce a short implementation plan.
3. Identify data/security/accessibility implications.
4. State acceptance criteria and test commands.
5. Wait for approval where the task affects a provisional architecture decision or expands MVP scope.

## Completion format
Summarise: objective, key changes, files, checks run/results, known limitations, and PR/branch details.
