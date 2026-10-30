# CaseForge — MVP Scope

**Status:** Proposed scope for owner approval.

## MVP objective
Deliver one complete, technically coherent learner investigation that demonstrates the full CaseForge learning loop: inspect synthetic evidence → adjudicate triage claims → explain reasoning → write/export a report.

## Included
1. Product landing/overview explaining the training purpose and limitations.
2. One fully playable synthetic investigation.
3. Searchable/filterable evidence records with stable evidence IDs and UTC timestamps.
4. A small set of AI-triage claims with three explicit decisions:
   - Supported by the supplied evidence.
   - Contradicted by the supplied evidence.
   - Not established / needs more evidence.
5. Feedback with evidence references, rationale, and limitations for each claim.
6. Transparent scoring rubric with a clear explanation of what the score measures.
7. Analyst report builder covering assessment, confidence, findings, evidence references, recommended actions, and limitations.
8. Export to a portable text/Markdown format.
9. Responsive and keyboard-accessible interaction.
10. Automated tests for case data, adjudication, scoring, and report generation.

## Not included in MVP
- User accounts, passwords, social login, or profiles.
- Cloud-saved progress or learner dashboards.
- Payments, subscriptions, coupon codes, or licence enforcement.
- Real-time AI calls or model selection.
- Production analytics, advertising, or behavioural tracking.
- Instructor portal, cohort management, or gradebook.
- Multiple paid cases. Additional case concepts remain roadmap items until individually authored and reviewed.

## Definition of done
- The complete case can be finished without broken controls or dead ends.
- Every claim has a defensible answer key, exact supporting/contradicting evidence references, rationale, and a limitation statement.
- The scoring logic is deterministic, tested, and explained to the learner.
- Reports preserve uncertainty and clearly state that the scenario is synthetic.
- User-supplied content is safely rendered and cannot inject executable HTML.
- Core user journey works on mobile and desktop with keyboard-only operation.
- Automated checks pass and the exact commands/results are recorded.
- An independent SOC practitioner or qualified instructor reviews the case before it is marketed as professional-grade training.

## Delivery sequence
1. Inspect current repository and approve architecture.
2. Create application foundation and automated test setup.
3. Implement the case data model and validation.
4. Implement the evidence explorer and claim audit.
5. Implement scoring, feedback, and report export.
6. Run security, accessibility, responsive, and content review.
7. Conduct external user tests and refine.
