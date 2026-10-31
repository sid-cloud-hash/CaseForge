# CaseForge Quality Baseline

**Captured:** 31 October 2026 | **Source commit:** `01b887a96f948bec58e3f8e431d6632735b83e15` | **Machine-readable evidence:** [`QUALITY_BASELINE.json`](QUALITY_BASELINE.json)

This is the first verified baseline captured before the Issue #13 quality
reporting and accessibility additions. It is an evidence record, not a product
score or a claim that human reviews have occurred.

## Functional and engineering checks

| Check                                                                                       | Result                                                                   |
| ------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| `npm ci`                                                                                    | Passed; 241 packages installed, zero reported vulnerabilities            |
| `npm run format:check`                                                                      | Passed                                                                   |
| `npm run lint`                                                                              | **Failed**; ESLint scanned generated JavaScript under `src-tauri/target` |
| `npm run typecheck`                                                                         | Passed                                                                   |
| `npm run test`                                                                              | Passed; 3 files, 19 tests                                                |
| `npx playwright install chromium`                                                           | Passed                                                                   |
| `npm run test:e2e`                                                                          | Passed; 8 Chromium tests                                                 |
| `npm run build`                                                                             | Passed                                                                   |
| `npm audit`                                                                                 | Passed; zero vulnerabilities                                             |
| `npm audit --omit=dev`                                                                      | Passed; zero vulnerabilities                                             |
| `cargo fmt --manifest-path src-tauri/Cargo.toml -- --check`                                 | Passed                                                                   |
| `cargo metadata --locked --manifest-path src-tauri/Cargo.toml --format-version 1 --no-deps` | Passed                                                                   |

The lint failure is reproducible when a local Tauri build has populated the
ignored native `target` directory. The Issue #13 iteration excludes generated
Tauri output from ESLint and must verify the result after the fix.

## Web build measurements

Measurements are the actual files from the production build at the source
commit above. Gzip sizes use Node's `gzipSync`.

| Asset type | Raw bytes | Gzip bytes |
| ---------- | --------: | ---------: |
| HTML       |       664 |        395 |
| CSS        |    32,205 |      6,316 |
| JavaScript |   266,068 |     80,413 |

Vite reported 251 ms for bundling; the complete `npm run build` duration was
not separately captured. No runtime performance budget is asserted.

## Accessibility, desktop, and human evidence

- The baseline had no axe scans. Existing browser checks covered keyboard use,
  responsive reflow, and selected contrast pairs.
- Manual screen-reader review was not verified.
- No fresh Windows installer was supplied to this baseline evaluation; no
  historical installer is substituted for a current artifact.
- Installed-app offline learner flow and Markdown export were not verified.
- CF-001 remains a draft pending independent qualified SOC practitioner review.
- No external learner or instructor feedback was collected.

The latest evaluation command writes per-run JSON and Markdown to
`artifacts/quality/`; those generated files are intentionally ignored. CI
uploads its reports as workflow artifacts.
