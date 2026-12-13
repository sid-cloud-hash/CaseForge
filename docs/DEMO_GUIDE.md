# CaseForge 5-minute Demo Guide

## 1) 30-second introduction

CaseForge is an evidence-first SOC investigation practice product. Learners are given synthetic incident records and must evaluate confident triage claims against actual evidence, separate facts from assumptions, and write defensible conclusions.

## 2) Target user and problem

- **Target user:** aspiring SOC analysts, early-career defenders, and instructors.
- **Problem solved:** many learners can read alerts but struggle to validate whether incident claims are truly supported by available records.

## 3) Demo setup (before the meeting)

1. `npm ci`
2. `npm run dev`
3. Open the local URL printed by Vite.

For stable demo playback, use a desktop viewport and keep browser zoom at 100%.

## 4) Guided walkthrough (about 4 minutes)

### A. Overview (45 seconds)

1. Open CaseForge home.
2. Explain that all case data is synthetic and focused on investigation reasoning.
3. Click **Start the free case**.

Talking point: “This is a practice lab, not a live SOC console.”

### B. Briefing and evidence explorer (75 seconds)

1. Review the case briefing.
2. Click **Begin evidence review**.
3. Use **Search evidence records** (for example `JOB-7712`) and source filters.
4. Open an event and point out timestamped evidence IDs and context.

Talking point: “Learners must cite records, not just intuition.”

### C. Claim audit (75 seconds)

1. Click **Continue to claim audit**.
2. For each claim, select **Supported**, **Contradicted**, or **Not established**.
3. Emphasize that missing telemetry is treated as unknown, not proof.

Talking point: “The workflow rewards defensible uncertainty instead of overclaiming.”

### D. Feedback and report export (60 seconds)

1. Click **Check my analysis** to show rubric-based feedback.
2. Click **Build your analyst report**.
3. Add a short findings summary.
4. Click **Download Markdown** and show the exported `.md` file.

Talking point: “Outputs stay local to the learner’s machine in this MVP.”

## 5) Value summary (30 seconds)

- Structured investigation reasoning practice.
- Transparent evidence-to-claim linkage.
- Portfolio-friendly report artifact generation.
- No account or cloud setup needed for the free formative case.

## 6) Honest limitations to state clearly

- The library offers four draft cases. This walkthrough covers CF-001.
- Feedback logic is deterministic and inspectable by design.
- No backend, account system, hosted persistence, payments, or live AI provider in the MVP.
- Windows installer artifacts are unsigned for now.
- Manual accessibility review and independent SOC practitioner case review remain release gates.

## 7) Closing line

For an instructor debrief, open the matching case card, download the instructor rubric and compare its case version with the learner’s exported report. Discuss one conclusion, its cited evidence and the limits of what the evidence establishes.
