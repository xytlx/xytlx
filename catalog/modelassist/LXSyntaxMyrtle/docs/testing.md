# Checks for 0.1.0

Windows 11 Pro build 22631, Node.js 24.22.3. Tested locally in isolated headless desktop Chrome 158.0.8127.108 and Microsoft Edge 159.0.4402.78, using Playwright 1.62.1. Neither macOS hardware nor other Node versions were tested.

From the extracted source folder run

```sh
node build.cjs
node --test tests/core.cjs
node --test tests/adapter.cjs
node tests/browser.cjs "LXSyntaxMyrtle.html" chrome
node tests/browser.cjs "LXSyntaxMyrtle.html" msedge
```

The browser script also accepts the absolute path of a separate HTML copy. It needs Playwright available to Node and the corresponding installed desktop browser. For accessibility checks set AXE_PATH to a trusted local axe.min.js before running the script. The recorded runs used axe-core 4.10.3. No testing libraries are bundled.

- Core passed 7 tests covering nested pointers and positions, numeric and Unicode bounds, null and enums, unsupported and malformed schemas, invalid JSON, unusual keys, batch modes and limits.
- Adapter passed 3 tests against live processes. The suite exercises CLI input, initialization, discovery, calls, UTF-8 splits, framing, malformed and oversized messages, error recovery and both languages.
- Both browser runs passed on offline file URLs. Interactions included sample inspection, real button and keyboard input, schema rejection, file import, single answers, JSON arrays, JSONL, append, multiple errors on one line, editing and restoring, download content, language changes during edits, reopening, unavailable storage and invalid preferences. No outbound web requests were observed. All four automated accessibility scans per browser returned zero reported violations, covering the sample, import error, corrected Chinese view and empty state. This is limited automated evidence.
- Checked 960, 1280 and 1440 CSS pixel desktop widths. At 125% and 200% zoom equivalents the tests use reduced CSS viewports of 1152 × 720 and 720 × 450 with device scale factors of 1.25 and 2. This models desktop scaling without changing system or browser preferences.

Testing uses synthetic records. No live model, assistant account, public release or remote environment is required.
