# Verification for 0.1.0

## Tested locally

| System | Runtime | Observations |
| --- | --- | --- |
| Windows 11, build 22631 | Node.js 24.22.3 | 9 simulation tests and 5 real stdio process tests passed |
| Windows 11, build 22631 | Edge 159.0.4402.78 | Offline local file, both languages, all browser assertions passed |
| Windows 11, build 22631 | Chrome 158.0.8127.108 | Offline local file, both languages, all browser assertions passed |

The browser tests launched installed desktop browser channels headlessly in fresh contexts with a Chinese locale and offline networking. Neither page produced an external request, console error or page exception. The preview is the English example captured in Edge. The same test reads live accessibility roles and names. Desktop widths of 1440, 1280, 960 and 800 CSS pixels and 200% CSS content zoom were exercised. This is a functional walkthrough, not a full assistive technology audit. macOS, Node.js 22 itself, other browsers and third-party MCP hosts were not tested.

## Repeat from a source directory

Use Node.js 22+ with native CommonJS support. Build and unit tests use only Node built-ins. Browser testing also needs Playwright available to Node and the selected desktop browsers installed. These test tools are not required for the standalone app. In PowerShell run the following from the extracted source root.

```powershell
node build.cjs
node --test tests/core.cjs tests/adapter.cjs
$html = (Resolve-Path './LXRetryOleaster.html').Path
node tests/browser.cjs "$html" msedge
node tests/browser.cjs "$html" chrome
Get-Content -Encoding utf8 ./adapter/example.ndjson | node ./adapter/main.cjs
```

The browser tests also accept an absolute path to a separate copy of the HTML. For standalone adapter verification, set LX_ADAPTER_ENTRY to the absolute path of main.cjs from the extracted adapter before running tests/adapter.cjs. The optional LX_SHOTS variable points to an existing directory for screenshots and an accessibility snapshot. Test downloads use a new temporary folder under tests.

## Expected checks

- The example ends at 5,030 ms after 5 attempts for A and 1,860 ms after 3 attempts for B. The third A response is a 2,200 ms success converted into a 1,200 ms timeout. Select row 03 to inspect it.
- Change A retries to 1. A takes 3,230 ms. Switch languages, check the edit survived, then reload to check that only the preference was saved. Invalid and unavailable preference storage fall back to English on startup.
- Press Alt+/ and search for Export. Enter focuses the control. Escape returns to the previous focus. Check pause, step, previous and finish controls. Remove every model, add one and load the example again.
- Try malformed JSON and an empty duration. Correct the input without losing other fields. Save a scenario, change a name and reimport the saved JSON. Both runs in the result JSON must match the shared engine. CSV protects formula-like names.
- Tests cover inclusive timeout and budget boundaries, clipped waits, missing inputs, explicit stop, exhausted candidates, model switching, retry resets, bounded counts and 209 different deadlines. The stdio tests check initialize, notification silence, ping, schemas, language, invalid calls, oversized input recovery and the maximum 252 attempts per policy.
- The separate adapter example reports 194 ms and 20 ms. It has different events from the browser example.
