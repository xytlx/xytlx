# Test evidence for 0.1.0

Local tests on Windows 11 build 22631 used Node.js 24.22.3. The core and adapter suites passed 13 and 5 tests respectively. Node 20 is the intended API floor and was not independently run. No macOS device or third-party assistant was tested.

## Repeat from extracted source

Run these commands in the project folder. The build uses only Node built-ins and writes LXToolBarbet.html.

```text
node build.cjs
node --test tests/core.cjs
node --test tests/adapter.cjs
node tests/browser.cjs "<absolute path to LXToolBarbet.html>" msedge
node tests/browser.cjs "<absolute path to LXToolBarbet.html>" chrome
```

Use the actual absolute HTML path. The last two commands require locally resolvable Playwright and installed browsers. Set AXE_JS to a local axe.min.js to include accessibility scans without rule overrides. No package is required to run the product. To verify the adapter ZIP in isolation, extract it into the adapter folder of a fresh test copy in place of that folder's contents. Run the adapter suite again.

## Evidence

| System | Desktop browser | Result |
| --- | --- | --- |
| Windows 11 | Edge 159.0.4402.78 | Passed |
| Windows 11 | Chrome 158.0.8127.108 | Passed |
| macOS | Desktop browsers | Untested |

- Core checks covered three documentation subsets, continuation lines, blank descriptions, mismatches, duplicate source names, explicit mapping, locked content and a generated family of 40 tool shapes. Rejected malformed data, duplicate JSON keys, unsafe numbers and stale or repeated choices.
- Node child processes exchanged UTF-8 lines in English and Simplified Chinese. Tested negotiation, initialization notification, discovery, ping, preview, revision, unknown tool, malformed and oversized frames, recovery and one-shot CLI results.
- Playwright 1.62.1 ran offline against file URLs with a Chinese browser locale. Checked a fresh English start, keyboard operation, persistence, invalid preferences, blocked storage, user input, cancellation, undo, restore, duplicate selection, literal markup, long names, file loading, invalid JSON recovery and three downloaded JSON payloads. No HTTP requests or page errors were observed.
- Checked desktop widths of 960, 1280 and 1440 CSS pixels with 100%, 125% and 200% CSS zoom, including the review dialog. These are layout simulations. axe-core 4.10.3 reported no violations on the tested English example, review dialog and Chinese tool view. This is an automated sample, with no screen reader certification or human usability study.
