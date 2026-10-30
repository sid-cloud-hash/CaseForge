# CaseForge — Architecture Decision Register

**Status:** No production stack has been approved yet.

Record each material architecture decision here. Do not treat an agent recommendation as an approved decision until the product owner accepts it.

## ADR-001 — Application framework and rendering
- **Status:** Proposed / awaiting technical assessment.
- **Decision needed:** Select the frontend framework, language, rendering strategy, and build tooling for a low-cost, maintainable MVP.
- **Options to compare:** A lightweight static frontend, React with Vite, and a server-rendered framework such as Next.js.
- **Evaluation criteria:** MVP complexity, accessibility, performance, deployment fit, developer ergonomics, security surface, maintenance burden, and total cost.
- **Constraint:** Do not introduce a complex backend solely for the first static case.

## ADR-002 — Backend and persistence
- **Status:** Deferred until learner accounts or saved progress are justified.
- **Decision needed:** Whether Supabase is needed for the first release or should remain a later-stage option.
- **Constraint:** No user accounts, stored progress, or privileged API until a concrete data requirement and access model are approved.

## ADR-003 — Hosting and deployment
- **Status:** Awaiting comparison.
- **Decision needed:** Choose between available static hosting and a full-stack deployment path.
- **Evaluation criteria:** Cost, supported framework, custom domain, build pipeline, environment variables/secrets, rollback, logs, and regional availability.

## ADR-004 — Payments and commercial delivery
- **Status:** Deferred.
- **Decision needed:** Compare payment processor versus merchant-of-record options for an India-based seller serving international customers.
- **Constraint:** No checkout or payment collection in MVP.

## ADR-005 — AI integration
- **Status:** Excluded from MVP.
- **Decision:** The MVP uses deterministic, reviewed educational feedback. Any later model integration requires a separate safety, privacy, cost, and evaluation decision.
