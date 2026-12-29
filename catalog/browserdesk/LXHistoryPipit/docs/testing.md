# Verification for 0.1.0

On 2026-12-29 the Windows 11 Pro desktop test environment (build 22631) used Node.js 24.22.3, Chrome 158.0.8127.108 and Edge 159.0.4402.78. Tests use synthetic visits in temporary profiles. No user's history was needed.

- Core tests exercise inclusive local dates, repeated visits, nonlocal visits, scheme and domain rules, malformed files, capacity guards, sample identification, time slicing, cancellation and merge stability.
- Reader checks open the HTML directly using a Chinese browser locale with networking disabled. They cover English fallback, both switches, reload, invalid and unavailable storage, Alt+/ search and focus return, data and markup treated as text, multi-file merging, export, clear, recovery, date/domain filters and reimport. Desktop viewports include 1440 × 900 and a narrow 800 × 700 window.
- Extension checks load the unpacked manifest, invoke the toolbar action and confirm optional access is initially absent. An invalid domain blocks the request. A stubbed denial exercises the recovery UI. To test a positive grant without clicking native UI, an isolated fixture first declares history at install, then reloads the original manifest at the same temporary path. The test checks that the original optional declaration is active and the grant exists before starting capture. Real browser history APIs query visits to six intercepted test URLs, including a repeat. Only three qualifying visits should remain. The test confirms URL query removal, timestamps, downloaded JSON and revocation.
- Native prompt interaction, assistive technology, macOS, other browsers, enterprise policy and recovery of incomplete browser data are outside this automated coverage. The checks do not certify accessibility or exhaustive sensitive-site detection.

## Repeat locally

Run in the source folder. Node.js 22+ is sufficient for the build and core suite. Browser tests additionally need Playwright available to Node and both named desktop channels installed with support for the Extensions debugging domain. Keep the unpacked directory and HTML in separate locations. Pass absolute paths as arguments.

```text
node build.cjs
node --test tests/core.cjs
node tests/browser.cjs "<absolute path to LXHistoryPipit.html>" chrome
node tests/browser.cjs "<absolute path to LXHistoryPipit.html>" msedge
node tests/extension.cjs "<absolute unpacked extension folder>" chrome
node tests/extension.cjs "<absolute unpacked extension folder>" msedge
```

## Manual checks

1. Use a fresh test profile, load the unpacked folder and visit a few non-private web pages including a repeat. Choose Read history, cancel the native prompt and confirm the workspace is unchanged. Retry, grant access and check the dates and an excluded host. If the browser remembers a previous decision it may skip the prompt.
2. Save JSON. Open the standalone HTML without network access. Import the file twice, verify counts stay fixed and inspect timestamps. Try a bad JSON file. Confirm the earlier records remain. Filter down to one domain and export again, then reload only the new file.
3. Switch languages while editing filters. Check contrast and focus in light and dark desktop settings, increase browser zoom and confirm controls remain reachable with Tab. Use Escape to close a dialog. Open a visit, check its URL, then dismiss it without navigating away.
4. Remove the test extension and reopen a saved snapshot offline. Compare the source archive's rebuilt HTML byte for byte with the distributed HTML.
