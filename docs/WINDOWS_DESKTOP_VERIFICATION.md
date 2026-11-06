# Windows desktop verification

The Windows installer workflow builds an NSIS artifact from the tested
checkout, silently installs it, and first verifies that the installed process
remains open for eight seconds. It then launches the executable from that
installation directory through Tauri's documented W3C WebDriver route:
`tauri-driver` with Microsoft Edge WebDriver and the Selenium Node client. The
test capability points to the installed executable, not the build output.

The workflow installs the pinned `tauri-driver` release and obtains Microsoft
Edge WebDriver from Microsoft's release endpoint. Before downloading it, the
workflow checks that the driver's first three version components match both
the installed Microsoft Edge and WebView2 Runtime versions. These components
must match per [Microsoft's WebDriver guidance](https://learn.microsoft.com/en-us/microsoft-edge/webdriver/).
The Tauri implementation follows its
[WebDriver overview](https://v2.tauri.app/develop/tests/webdriver/) and
[direct Selenium example](https://v2.tauri.app/develop/tests/webdriver/example/selenium/).
The packaged app does not ship a WebDriver plugin, persistent debugging port,
or additional permission. For the W3C session only, the test passes
`webviewOptions.additionalBrowserArguments: ["--remote-debugging-port=0"]`
through Tauri's `tauri:options` capability so WebView2 can allocate an
ephemeral port. This is test-session configuration, not app configuration, and
the test uses Tauri's W3C WebDriver interface rather than a separate CDP client.

The automated UI journey exercises synthetic Case 001, evidence search, claim
feedback, report preview, and local Markdown generation. It checks the report
Blob's filename and contents and inspects WebView Resource Timing entries for
external HTTP(S) origins. Resource Timing is a limited browser-side check; it
is not comprehensive network monitoring and does not establish that the
operating system is disconnected. The workflow retains the installer,
quality reports, and a screenshot as artifacts. A failed or skipped UI
journey is never reported as a pass.

## What automation does not establish

- CI does not emulate renderer-offline mode or disconnect Windows from its
  network. WebDriver coverage does not verify OS-level network isolation.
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
