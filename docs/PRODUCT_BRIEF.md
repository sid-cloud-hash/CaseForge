# CaseForge — Product Brief

**Status:** Working brief; validate with prospective learners and instructors before commercial commitments.

## Product definition
CaseForge is an evidence-first SOC investigation practice lab. It helps learners practise evaluating AI-generated incident triage claims against synthetic evidence, separating recorded facts from assumptions, and writing defensible investigation reports.

## Problem to solve
Security learners may practise alert recognition and tool usage without enough structured practice challenging confident incident summaries. In real investigations, an analyst must determine which statements are supported, contradicted, or still unresolved, cite the records behind a conclusion, and state what the evidence cannot establish.

## Initial audiences
1. Early-career and aspiring SOC analysts who want structured investigation reasoning practice.
2. Cybersecurity learners who want portfolio-quality practice artifacts clearly labelled as synthetic exercises.
3. Later audience: instructors, bootcamps, and training providers who need reusable exercises, answer keys, and transparent rubrics.

## Core value proposition
Practise the judgement that sits between an alert and an incident conclusion: inspect evidence, audit each claim, preserve uncertainty, and communicate a reviewable decision trail.

## Product principles
- Evidence before confidence.
- Facts, inferences, and unknowns must remain distinguishable.
- All initial case data is synthetic and documented.
- Feedback explains why an answer is defensible.
- Scoring evaluates the exercise rubric, not professional competence.
- No fabricated certification, employment guarantee, or customer proof.
- Privacy-conscious design and minimum data collection.
- Accessible, responsive, low-friction learning.

## Visual and interaction direction
- Create a distinctive CaseForge identity; do not copy another product's exact layout, assets, illustrations, or page composition.
- Use a warm, restrained palette: deep charcoal/earth tones, warm cream surfaces, and a controlled burnt-orange accent.
- Use clear editorial typography, generous whitespace, strong hierarchy, and restrained motion. Let the evidence and task itself remain the visual focus.
- Make dense evidence tables readable and navigable; clarity and legibility outrank decoration.
- Support both light and dark colour schemes, visible keyboard focus, reduced motion, and responsive layouts.
- Aim for a polished professional training workspace, not a generic admin template or an over-animated marketing page.

## Initial learning outcomes
A learner should be able to:
- Navigate a compact synthetic evidence pack.
- Locate records relevant to a specific triage statement.
- Classify a statement as supported, contradicted, or not established by available evidence.
- Cite evidence IDs and explain the reasoning.
- Identify missing telemetry and avoid overclaiming impact or attribution.
- Propose proportionate next investigative steps.
- Produce a concise report with assessment, confidence, findings, limitations, and actions.

## Initial case direction
The first vertical slice is an identity/SaaS investigation involving suspicious authentication activity, MFA/session context, a mailbox-rule change, a data query/export job, and an explicit evidence gap around transfer completion. The exercise must not claim exfiltration solely because an export job started. Exact case data and answer keys require technical review before release.

## Business hypotheses — not validated facts
- A free interactive case can demonstrate the method.
- A paid multi-case pack may appeal to individual learners.
- An instructor/cohort licence may be a later offer.
- Proposed prices must be tested through customer interviews and real purchase-intent experiments before being treated as validated.

## Out of initial scope
- Live enterprise telemetry ingestion.
- Operating a real SOC or making containment decisions.
- Malware execution or live-target scanning.
- Live AI model inference unless separately approved and safety-tested.
- Payments, subscriptions, or licence enforcement in the first development milestone.
- Certificates or job-readiness claims.
- Full institutional administration and learner management.
