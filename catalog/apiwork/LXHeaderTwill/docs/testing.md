# Test evidence for 0.1.0

The offline single file was exercised on Windows 11 build 22631 with Node.js 24.22.3, Playwright 1.62.1 and axe-core 4.10.3. Tests use invented names, paths and header values. No personal browser profile or API service is needed.

| Operating system | Desktop browser | Evidence |
| --- | --- | --- |
| Windows 11 | Edge 159.0.4402.78 | Passed the offline interaction suite |
| Windows 11 | Chrome 158.0.8127.108 | Passed the offline interaction suite |
| macOS | Desktop browsers | Not tested |

## Repeat

From the extracted source folder, with Node.js 20 or later, run the following commands. The first two require only Node built-ins. The last two require Playwright resolvable by Node and the corresponding installed browser. Supply the absolute path to the standalone HTML under test. To repeat the optional accessibility scans, set `AXE_PATH` to a trusted local axe-core script before testing. These tools are separate from the app.

```sh
node build.cjs
node --test tests/core.cjs
node tests/browser.cjs "/absolute/path/LXHeaderTwill.html" msedge
node tests/browser.cjs "/absolute/path/LXHeaderTwill.html" chrome
```

The 11 engine tests cover layer ordering and case folding, disabled history, exclusions, re-entry, competing environments, nested references, expansion depth with a warm cache, cycles, missing values, unbound sensitive references, malformed input, encoded and literal newlines, bulk separators, unselected requests, tampered derived arrays and round trips.

The browser checks use isolated, offline browser contexts with a Chinese browser locale. They assert English on first launch, explicit language persistence and fallback, edit retention, keyboard activation and dismissal, an empty workspace, new requests, environment reordering, trace history, exclusions, undo, bulk editing, missing references, cycles, input treated as text, import cancellation, invalid JSON recovery and both downloads. The harness delays one synthetic file read to exercise cancellation. It observes the file chooser and actual downloaded bytes. No page HTTP(S) requests or page exceptions were observed.

Both languages were exercised at desktop widths 960, 1280 and 1440 CSS pixels. The harness emulates 125% and 200% desktop zoom at 1440 pixels by adjusting the CSS viewport and device pixel ratio together through the Chromium debugging protocol. Browser menu zoom and macOS hardware were not tested.

Full default axe scans found no violations in the English sample, expanded provenance, Chinese request and editing dialog in these runs. A heading was checked in the accessibility tree. These checks do not establish full accessibility compliance or replace assistive technology testing.

## Short manual walkthrough

Open the standalone HTML from a local folder. In List orders, open X-Region and confirm that switching the order of Defaults and Staging changes the region. Disable a winning row, check inheritance, then exclude the field locally. Compare the exported collection's resolved array with the preview. Reopen the copy in a new session and use Undo to return to the sample.
