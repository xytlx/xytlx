# Rebuild and test 0.1.0

Run the commands from the extracted source directory. Only the standalone HTML is needed to use the app. Building and running core tests need Node.js 22 or newer. The project has no runtime packages.

```sh
node build.cjs
node --test tests/core.cjs
```

The build reads the UTF-8 sources in `src/` and `icon.svg`, normalizes line endings and writes `LXEntrySieve.html`. It embeds a script digest in the content security policy. A clean build of this version must match the distributed HTML byte for byte.

## Browser checks

Use installed desktop Edge and Chrome with Playwright 1.62.1 and axe-core 4.10.3 available to Node. These are test-only dependencies. If needed, install them in an isolated test directory with `npm install --no-save --package-lock=false playwright@1.62.1 axe-core@4.10.3`. Return to the source directory and set `NODE_PATH` to the resulting node_modules directory for this shell. The test script accepts the absolute path to the release file.

```powershell
$html = (Resolve-Path ./LXEntrySieve.html).Path
node tests/browser.cjs "$html" msedge
node tests/browser.cjs "$html" chrome
```

To compare with a release, run both commands with the downloaded HTML path as well. An optional third argument specifies an existing directory for three screenshots of the synthetic example. Tests use fresh browser contexts, temporary files and synthetic data. No real statements are necessary.

| Check | Expected outcome |
| --- | --- |
| CSV parsing and mapping | BOM, quotes, multiline cells, comma, semicolon and tab inputs parse. Broken quoting, a header alone and excessive rows fail. Missing and reused columns require correction. |
| Arithmetic and dates | Exact signed decimal sums, valid leap days, explicit order for ambiguous dates and a round trip including zero. Mixed mapped currencies block export. |
| Six-entry fixture | With two separate 17.25 purchases, opposing 130 transfers, a −8.25 refund and 100.04 income, net is 57.29. With explicit refund inflow it is 73.79. Historical matches never contribute. |
| Sample and selection | Sample net is 1,145.95. Both coffee purchases remain selectable. The explicit refund inflow option changes net to 1,182.95. A 41-entry selection survives pagination and saves 41 rows. |
| File interactions | Open a fixture through the file chooser, drop another file, compare the original bytes after download, test read-only history, recover from malformed input, clear and restore the demo. |
| Output | Read the actual download. Verify checked records, normalized dates, signed amounts, guarded formula-like text, original descriptions and exclusions. |
| Languages | English first in a Chinese browser locale. Switch both ways with an unfinished mapping and selected rows. Reload with stored, invalid and blocked preferences. |
| Desktop layout | Check 720, 960, 1280 and 1440 CSS pixels in both languages. At 720 × 500 exercise mapping, keyboard focus, review and download. This approximates a 1440 × 1000 viewport at 200% zoom. |
| Accessibility and isolation | Run axe-core on both main views, entry details, mapping and help. Check keyboard operation with Space, Tab and Escape. Fail on page exceptions or HTTP requests in the offline context. |

## Verification scope

The reference environment used Windows 11 build 22631, Node.js 24.22.3, Edge 159.0.4402.78 and Chrome 158.0.8127.108. Browser checks run headlessly on installed channels using file URLs, with the browser context offline. Automated checks do not establish full accessibility conformance. No macOS, physical zoom, screen-reader or third-party ledger compatibility claim is made.
