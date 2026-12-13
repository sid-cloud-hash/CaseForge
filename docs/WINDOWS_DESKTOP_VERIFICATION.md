# Windows desktop verification

The Windows installer workflow builds an NSIS artifact from the tested
checkout, silently installs it, and verifies that the installed process remains
open for eight seconds. It retains the installer and quality report artifacts,
but does not perform the installed-app UI journey. Earlier Windows 2022/2025 attempts failed
before the journey when EdgeDriver could not create a WebDriver session
(`DevToolsActivePort file doesn't exist`), including attempts with compatible
EdgeDriver versions and process-tree cleanup. In
[run 43013440017](https://github.com/sid-cloud-hash/CaseForge/actions/runs/43013440017),
the WebView2 Runtime and EdgeDriver both matched at `156.0.4314.58`, but session
creation still failed. The root cause is not established.

The workflow selects the report's automated-check exit status; it does not
convert a missing UI journey into a pass. The full evaluation is incomplete
without installed UI evidence and release readiness is blocked until owner
approval and manual verification. A failed attempted UI smoke or invalid
supplied evidence remains non-passing.

The local installed-app smoke remains available as `npm run test:desktop-ui`.
It uses Tauri's documented W3C WebDriver route (`tauri-driver`, Microsoft Edge
WebDriver, and Selenium), targeting the executable from a silent-installed
application. The packaged app does not ship a WebDriver plugin, debugging
port, or additional permission, and the test does not use a separate CDP
client. For a manual owner run, install the app and compatible drivers, then set
`CASEFORGE_APP_BINARY` to the installed executable,
`CASEFORGE_INSTALL_DIRECTORY` to the directory where that exact installer was
freshly installed,
`CASEFORGE_INSTALLER_PATH` to the exact installer, and `TAURI_DRIVER_PATH` to
`tauri-driver`. Ensure `msedgedriver` is on `PATH`. Supply
`CASEFORGE_INSTALLER_SOURCE_COMMIT` and
`CASEFORGE_INSTALLER_APP_SOURCE_TREE_SHA256` from the exact installer build,
set `CASEFORGE_DESKTOP_UI_SMOKE_ENABLED=true`, and run
`npm run quality:report`. For example, the application-tree hash for the
current checkout can be printed with:

```powershell
node --input-type=module -e "import('./scripts/desktop-ui-evidence.mjs').then((module) => console.log(module.getApplicationSourceTreeSha256(process.cwd())))"
```

The smoke rejects an executable outside the supplied installation directory.
The hosted installer workflow also refuses a pre-existing install target and
records the installed executable SHA-256 with the installer artifact metadata.

The report's desktop UI command writes a versioned JSON receipt only after
every UI assertion and process cleanup succeeds. It records no local filesystem
paths or learner content. The receipt binds the measured installer SHA-256,
installed `caseforge.exe` SHA-256, installer source commit and application
source-tree hash, tested checkout/tree, required check identifiers, and owner
or GitHub Actions run metadata. The report independently hashes the configured
installer and installed executable and validates every binding. Unexpected
fields, absent/malformed receipts, mismatched hashes/source/run metadata, or
the legacy `CASEFORGE_DESKTOP_UI_SMOKE_STATUS=passed` string alone cannot pass
the installed UI gate. The application-tree hash covers the tracked `src/`,
`public/`, `src-tauri/`, `index.html`, `package.json`, `package-lock.json`,
`vite.config.ts`, and `tsconfig.json` Git tree entries; unrelated docs,
workflow, and quality-tooling edits do not change the app-source identity.

The report labels accepted local receipts **owner-run evidence passed for
identical binary** and labels UI automation performed in the same workflow as
**hosted UI smoke passed**. An owner receipt never changes hosted smoke status.
Receipts are intentionally unsigned: their hash/source checks establish that
the recorded identifiers match the measured files, not a cryptographic proof
that a human or WebDriver actually performed the UI journey. The owner-run
label is therefore a transparent self-attestation backed by the local smoke
script's success-only emission path, not an independently trusted hosted
attestation. If a gate requires independently executed hosted UI automation, a
valid owner receipt does not satisfy that requirement.
Microsoft's WebView2-specific guidance requires the Edge WebDriver used for
the optional local smoke to match the WebView2 Runtime used by the app.
Windows command cleanup in the quality runner now records descendant process
identities (PID + creation time) from process-exit snapshots and verifies
cleanup against those identities. A root command that exits with code 0 but
leaves live descendants is reported as `EORPHANED` (not a clean pass), and
cleanup is bounded and verified before completion.

The smoke writes bounded, test-only session diagnostics beneath the ignored
`artifacts/quality/desktop-ui-diagnostics/` directory. They include the installed
executable hash, session and driver-exit status, allowlisted driver-output
events, and bounded snapshots of processes descended from the test driver.
Snapshots report counts and whether debugging arguments, the
`DevToolsActivePort` profile file, and a listener owned by the driver process
tree were observed, not command lines, paths, or port numbers. An unobserved
listener is unknown, not proof of absence. Application exit codes
are not measured, and a missing or inaccessible process snapshot is marked
unavailable. Diagnostics do not establish successful UI verification and do
not change the hosted gate.

When run successfully, the UI journey exercises synthetic Case 001, evidence
search, claim feedback, report preview, and local Markdown generation. It
checks the report Blob's filename and contents and inspects WebView Resource
Timing entries for external HTTP(S) origins. Resource Timing is a limited
browser-side check; it is not comprehensive network monitoring and does not
establish that the operating system is disconnected.

## What automation does not establish

- CI does not emulate renderer-offline mode or disconnect Windows from its
  network. The hosted WebDriver session-creation failure also leaves installed
  UI behavior unverified in CI. WebDriver coverage does not verify OS-level
  network isolation.
- The WebView2 bootstrapper can download the runtime during installation. A
  first install may require internet when the Evergreen WebView2 Runtime is not
  already available. Test offline use only after the runtime and application
  have both been installed.
- A startup check and automated UI journey do not replace owner visual review,
  screen-reader review, practitioner review, or testing on representative
  Windows hardware.
- The workflow's Authenticode status is reported as evidence; it is not a
  product-owner trust decision or a claim that the installer is signed by a
  verified publisher.

## Installer from run 43045907295

The `CaseForge-Setup-x64.exe` installer from
[run 43045907295](https://github.com/sid-cloud-hash/CaseForge/actions/runs/43045907295)
has reported SHA-256
`a6c8d11b82a2809949e13bc977b139a6b8626126fcdffb272d1da2a1d48bb373`,
size 1,946,573 bytes, and Authenticode status `NotSigned`. The owner has not
independently confirmed testing this installer. No individual checklist step
is marked complete for it, and Windows and WebView2 versions were not supplied.

The workflow's hosted UI journey was not run and its full evaluation remains
incomplete, with release readiness blocked. Installed UI, the complete
OS-disconnected journey and export, keyboard-only, screen-reader, mobile,
privacy/network, and independent practitioner checks remain unverified for
this installer. No release approval is implied.

## Owner-reported verification of run 43025801865

The owner reported successfully installing and starting CaseForge, viewing the
overview, opening Case 001, searching evidence, completing the claim audit,
viewing feedback and report preview, exporting Markdown, and inspecting the
exported file in Notepad. The owner confirmed report readability and application
operation with the network disconnected after installation.

The reported artifact is `CaseForge-Setup-x64.exe` from
[run 43025801865](https://github.com/sid-cloud-hash/CaseForge/actions/runs/43025801865),
1,946,034 bytes, SHA-256
`78f1f7ba0ed88faa519efd976264c598aa8e38cb61af5a403d74cac6082cde7c`,
with Authenticode status `NotSigned`. This is an owner report, not hosted UI
automation or cryptographic attestation. Windows and WebView2 version details
were not supplied. The specific disconnected actions were not recorded, so the
full offline journey and export remain unverified. It does not establish
keyboard-only, screen-reader, mobile, privacy/network, or independent
practitioner review. It applies only to this installer; a newly built installer
must be checked separately. No release approval is implied.

## Owner manual checklist

Use a test machine and a fresh installer artifact from the exact workflow run
being reviewed. Do not use real incident data or enter personal information.
Record the installer SHA-256, Windows version, WebView2 runtime version, and
the result of each step. Do not include learner answers or report prose in
shared evidence.

- [ ] Confirm the installer filename and SHA-256 match the workflow artifact;
      review its reported signature/publisher status before installation.
- [ ] Install and launch CaseForge. Confirm the application renders, identifies
      the case as synthetic, and has no startup error.
- [ ] Use keyboard-only navigation through the briefing and evidence explorer.
      Search for `JOB-7712`, inspect the matching records, and verify that
      evidence IDs and known limitations remain visible.
- [ ] Complete the claim audit, inspect the reasoning feedback, and open the
      report editor and preview. Confirm the preview is readable and the
      Markdown download contains the local report and synthetic-case notice.
- [ ] Close and reopen the application. Confirm learner answers, score, notes,
      and report prose were not restored or transmitted.
- [ ] After WebView2 and CaseForge are installed, disconnect the test machine
      from its network using the operating system's normal controls. Relaunch
      the installed application, complete the same learner journey, and
      download the Markdown report. Do not run this step on a managed machine
      if disconnecting it would violate local policy.
- [ ] Reconnect the machine and record any UI, accessibility, network, or
      export issue without sharing learner-authored content.

An unperformed step remains **not verified**. A successful W3C WebDriver
journey, a clean Resource Timing result, and renderer emulation must not be
substituted for the owner-run operating-system-disconnected test.
