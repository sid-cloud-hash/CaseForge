# Changelog

## v0.2.0 — four-case pilot (unreleased)

This release combines the work from November and December 2026 into one version.

### Added

- Case library with four synthetic cases: CF-001 identity and SaaS (beginner), CF-002 email and endpoint, CF-003 endpoint (both intermediate) and CF-004 cloud and AI agent audit (advanced).
- Search by keyword, filter by domain and progress, and per-case progress and score in the library.
- Evidence citation per claim, with a label-and-citation scoring rubric and explained feedback.
- Instructor rubric download for each case, matched to the case version.
- Opt-in saving of report drafts; progress export and import as a file; a single control to delete all saved progress.
- Print-to-PDF for the investigation report, alongside Markdown export.
- Error boundary with a recovery screen.
- `cargo audit` workflow for the desktop shell's Rust dependencies.
- Licences: MIT for the code (`LICENSE`) and CC BY-NC 4.0 for the case content (`LICENSE-CASES.md`).

### Changed

- Quality report hardened: stricter Markdown rendering and output encoding, PR evidence binding, and Windows process-tree cleanup checks.
- Windows installer workflow: bounded WebDriver readiness polls and a fix for a start-up smoke cleanup race.
- Exported Markdown strips bidirectional and zero-width control characters.

### Security

- Rust crates updated to fix RUSTSEC-2026-0592 (url), RUSTSEC-2026-0594 (cookie) and RUSTSEC-2026-0649, -0650 and -0659 (serde_json).
- npm overrides for patched `cross-spawn`, `minimatch` and `ws`.

### Known limitations

- All four cases are drafts pending independent SOC practitioner review.
- The Windows installer is unsigned. The installed-app UI journey does not run on GitHub-hosted Windows runners (WebDriver session creation fails with `DevToolsActivePort file doesn't exist`); CI verifies install, start-up and clean shutdown only. See `docs/WINDOWS_DESKTOP_VERIFICATION.md`.

## v0.1.0 — first case (1 November 2026)

- CF-001 investigation workflow: evidence explorer, claim review, feedback and Markdown report export.
- Quality report, CI and an unsigned Windows x64 installer built in CI.
