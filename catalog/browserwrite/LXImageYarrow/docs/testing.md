# Verification for 0.1.0

Tested on 2026-12-29 in isolated desktop browser profiles with Playwright 1.62.1 and Node.js 24.22.3. Tests run headless against installed browser channels. No regular browser profile is used.

| OS | Browser | Standalone HTML | Unpacked Manifest V3 |
| --- | --- | --- | --- |
| Windows 11 Pro 10.0.22631 | Chrome 159.0.8154.113 | Passed | Passed |
| Windows 11 Pro 10.0.22631 | Edge 159.0.4402.78 | Passed | Passed |
| macOS | Chrome and Edge | Untested | Untested |

## Replay

Run from the extracted source directory. Build and unit tests need only Node.js 22 or later. UI automation additionally needs an available Playwright package and installed Chrome and Edge channels with CDP support for loading unpacked extensions and triggering their toolbar actions.

```powershell
node build.cjs
node --test tests/core.cjs
$html = (Resolve-Path ./LXImageYarrow.html).Path
$extension = (Resolve-Path ./extension).Path
foreach ($channel in 'chrome','msedge') {
  node tests/browser.cjs $html $channel
  node tests/extension.cjs $extension $channel
}
```

To test a release directly, point the first path to the standalone file and the second to the extracted extension directory. Set the process temporary directory to a disposable location. Each extension test creates a profile there and leaves it for inspection. Only the isolated automation process enables extension debugging. An optional AXE_PATH environment variable may point to a local axe-core script for the two HTML language checks.

## Checks

- Five Node tests cover independent source records, relative addresses, descriptor and comma handling, unsafe schemes and credentials, duplicate references, invalid bases and expansion limits.
- HTML tests use a Chinese browser locale. They check English first run, preference persistence, invalid and blocked storage, round trips with work intact, action search, focus return, keyboard selection, JSON file contents, manual clipboard fallback, a local UTF-8 file, cancellation, oversized files, empty results, recovery, long strings, a 1440 × 900 viewport and 125% CSS zoom in a 1000 × 720 viewport. No HTTP(S) requests were observed. A script in supplied markup did not execute. The optional axe checks reported no violations in the tested offline states. This is not a full accessibility assessment.
- Extension tests use the actual toolbar popup with temporary tab access. Playwright fulfills a synthetic HTML page and its SVG fixtures locally. The chosen image differs from the fallback. Selection, viewport and page produce 4, 6 and 8 source records respectively. A selection ending immediately before a sibling image excludes that sibling. Tests compare the observed currentSrc and natural dimensions, detect extra page requests, verify a downloaded JSON file, and cover restricted pages, missing selections and language behavior. Clipboard text is captured at the write call to avoid replacing the operator's clipboard in routine tests.

## Manual smoke test

Open the HTML offline. Check the 7 example references. Replace the markup with `<img src="../view.jpg" alt="Valley">`. Find addresses, supply `https://example.org/field/page/` if prompted and try again. Expect `https://example.org/field/view.jpg`. Copy it, then check and export one row. Verify the downloaded JSON. Switch languages before exporting to check that the chosen URL stays intact.

For the extension, use an authorized HTTP(S) page with responsive images. Select an image-containing region first, scan the selection, then compare with the viewport and whole page. Check the current URL against the browser's image properties. Try a protected browser settings page and confirm a recovery message. No live third-party sites, screen reader sessions or managed enterprise profiles are part of the automated evidence.
