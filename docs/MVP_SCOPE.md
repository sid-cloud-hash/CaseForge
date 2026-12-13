# CaseForge — MVP Scope

**Status:** Approved initial scope as of 30 October 2026. Changes require a product-owner decision.

## MVP objective
Deliver one complete, technically coherent learner investigation that demonstrates the full CaseForge learning loop: inspect synthetic evidence → adjudicate triage claims → receive evidence-linked feedback → write/export a report.

## Included
1. Product landing/overview explaining the training purpose and limitations.
2. One fully playable synthetic investigation.
3. Searchable/filterable evidence records with stable evidence IDs and UTC timestamps.
4. A small set of triage claims with three explicit decisions:
   - Supported by the supplied evidence.
   - Contradicted by the supplied evidence.
   - Not established / needs more evidence.
5. Feedback with evidence references, rationale, and limitations for each claim.
6. Transparent deterministic local scoring rubric with an explanation of what the score measures.
7. Analyst report builder covering assessment, confidence, findings, evidence references, recommended actions, and limitations.
8. Safe export to a portable Markdown/text format generated locally in the browser.
9. Responsive and keyboard-accessible interaction.
10. Automated tests for case data, adjudication, scoring, feedback, and report generation.

## Not included in MVP
- User accounts, passwords, social login, or profiles.
- Cloud-saved progress or learner dashboards.
- Any backend API, serverless grading endpoint, Worker, or database.
- Payments, subscriptions, coupon codes, or licence enforcement.
- Live AI calls, AI model selection, or agentic incident handling.
- Production analytics, advertising, session replay, or behavioural tracking.
- Instructor portal, cohort management, or gradebook.
- Multiple paid cases or instructor-only answer keys.
- Real company telemetry, live security integrations, malware execution, or live target scanning.

## Important grading limitation
The free case is formative practice. Expected labels, scoring, and feedback are part of the client application and may be inspected. This is intentional and transparent; it is not a secure exam or certification. Paid/instructor-only answer keys require a future authenticated entitlement/content-protection architecture.

## Definition of done
- The complete case can be finished without broken controls or dead ends.
- Every claim has a defensible answer key, exact supporting/contradicting evidence references, rationale, and a limitation statement.
- The scoring logic is deterministic, tested, and explained to the learner.
- Reports preserve uncertainty and clearly state that the scenario is synthetic.
- User-supplied content is safely rendered and cannot inject executable HTML.
- Core user journey works on mobile and desktop with keyboard-only operation.
- Learner notes, answers, scores, and reports are never transmitted. They are saved only in the learner's browser storage and can be deleted from the case library (ADR-009).
- Automated checks pass and exact commands/results are recorded.
- An independent SOC practitioner or qualified instructor reviews the case before commercial release.

## Delivery sequence
1. Implement application foundation and automated test setup.
2. Implement the case data model and validate the synthetic evidence.
3. Implement the evidence explorer and claim audit.
4. Implement local scoring, evidence-linked feedback, and report export.
5. Run security, accessibility, responsive, and content review.
6. Conduct external user tests and refine.
