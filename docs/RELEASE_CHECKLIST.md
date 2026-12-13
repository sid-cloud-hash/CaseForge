# CaseForge Release Checklist

Use this checklist for internal demo readiness and public release gating. Do not mark an item complete without evidence.

## 1) Build requirements

- [ ] Node.js 24 and npm 11 verified.
- [ ] Rust toolchain `1.98.1` available for desktop build paths.
- [ ] Playwright Chromium installed for E2E and accessibility flows.

## 2) Automated validation

- [ ] `npm run format:check` passes.
- [ ] `npm run lint` passes.
- [ ] `npm run typecheck` passes.
- [ ] `npm run test` passes.
- [ ] `npm run test:e2e` passes.
- [ ] `npm run build` passes.
- [ ] `npm audit --audit-level=high` passes.
- [ ] `npm audit --omit=dev --audit-level=high` passes.
- [ ] `cargo fmt --manifest-path src-tauri/Cargo.toml --all --check` passes.
- [ ] `cargo metadata --manifest-path src-tauri/Cargo.toml --format-version 1 --locked --no-deps` passes.

## 3) Security and privacy

- [ ] No secrets or credentials committed in source, docs, or workflows.
- [ ] Learner inputs, notes, scores, and report prose remain local only.
- [ ] No unapproved telemetry, analytics, tracking scripts, or external AI calls introduced.
- [ ] Static-analysis findings reviewed with false positives and unresolved items documented.
- [ ] Any unresolved security findings clearly tracked with owner follow-up.

## 4) Accessibility and UX

- [ ] Automated axe checks pass on required flows.
- [ ] Keyboard-only investigation journey remains usable.
- [ ] Focus visibility and semantic labels verified in key screens.
- [ ] Manual screen-reader review status recorded (required before public “accessible” claims).

## 5) Windows packaging and installer evidence

- [ ] Windows installer workflow run created for the exact release commit.
- [ ] Installer artifact hash recorded.
- [ ] Silent install and startup smoke status recorded.
- [ ] Installed executable hash recorded.
- [ ] Hosted installed-UI smoke status recorded (or explicitly marked not run).
- [ ] Owner-run installed UI evidence status recorded.
- [ ] Offline runtime behavior after installation verified and documented.
- [ ] WebView2 bootstrapper dependency noted (first install may need network).

## 6) Signing and distribution posture

- [ ] Code-signing status documented.
- [ ] If unsigned, release channel is limited to internal/demo distribution only.
- [ ] Public distribution blocked until signing and trust requirements are met.

## 7) Documentation package

- [ ] `README.md` reflects only implemented capabilities.
- [ ] `docs/DEMO_GUIDE.md` is up to date with executable steps.
- [ ] `docs/QUALITY_GATES.md` and `docs/SECURITY_BASELINE.md` remain accurate.
- [ ] Known limitations are explicit and customer-facing claims remain truthful.

## 8) Versioning and release notes

- [ ] Version bump decided and applied where required.
- [ ] Release notes/changelog prepared from merged evidence.
- [ ] Regressions, breaking changes, and mitigations listed.

## 9) Owner-controlled actions (must be explicit)

- [ ] Maintainer approval granted for any `action_required` GitHub workflow runs.
- [ ] Pull request approved and merged by repository owner/maintainer.
- [ ] Release publication decision approved by owner.
- [ ] Public announcement assets reviewed for claim accuracy.

## 10) Final go/no-go statement

- [ ] **GO (internal demo):** evidence complete for customer/investor demonstration.
- [ ] **GO (public release):** all public-release gates complete, including signing and owner approvals.
- [ ] **NO-GO:** blockers listed with owner and target date.
