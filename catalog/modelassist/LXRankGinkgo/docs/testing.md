# Local test record · 0.1.0

Tested on 2026-12-27 with Windows 11 (build 22631) and Node.js 24.22.3. The page used file URLs in isolated, offline desktop contexts. Test inputs are synthetic. No daily browser profile or assistant account is required.

| Platform | Runtime | Observed result |
| --- | --- | --- |
| Windows 11 | Chrome 158.0.8127.108 | Passed the desktop flow, JSON comparisons and sampled axe checks |
| Windows 11 | Edge 159.0.4402.78 | Passed the same desktop flow and checks |
| Windows 11 | Node.js 24.22.3 | Six scoring checks and four subprocess checks passed |
| macOS | Desktop browsers and Node.js | Not tested |
| Other versions | Node.js 20, other browser versions | Not tested |

## Repeat from the source root

```sh
node build.cjs
node --test tests/core.cjs
node --test tests/adapter.cjs
node tests/browser.cjs "absolute-path-to-LXRankGinkgo.html" msedge
node tests/browser.cjs "absolute-path-to-LXRankGinkgo.html" chrome
```

Replace the quoted argument with the full path to the standalone HTML. The build and Node tests use only built-ins. The browser suite uses an existing resolvable Playwright installation (tested with 1.62.1) and installed desktop browsers. To repeat the optional audit, set AXE_PATH to a trusted local axe-core script (tested with 4.10.3). The test evaluates this script inside the isolated test page. To save three viewport captures, set CAPTURE_DIR to an empty directory. ADAPTER_DIR selects an extracted adapter directory for subprocess tests. None of these variables are needed to run the product.

## What was checked

- Hand calculation with two equal-length documents and one repeated term, length normalization, changing weights, Top K, typed IDs, conflicting text, same-source repeats, skipped slots, Chinese and English tokens, stable ties, malformed and empty results.
- Real stdio processes with initialization, notification, ping, discovery, a split UTF-8 message, tool execution, protocol fallback, oversized frames, bad calls and subsequent recovery. CLI and MCP outputs match. The README example returns ID 2 with source positions 2 and 1 and score 1.
- English on a fresh Chinese-locale context, explicit switching, reopening, invalid preference fallback and blocked storage. Keyboard selection, slider input, editor errors and recovery, local file selection, manual entry, literal markup, preserved CRLF, protected sample reset, export readback and comparison with the scoring engine. The large-list check used 500 hits and selected rank 100.
- Layout checks at 960, 1280 and 1440 desktop pixels. The 125% and 200% checks used equivalent CSS viewports and device scale factors. These simulate scaling without using native browser zoom. The preview is the 1440 × 900 English sample view. The other language exercise also used an original Chinese urban cooling example.

The automated accessibility checks cover selected states. They do not establish complete accessibility conformance or replace a screen reader study. No real retrieval service, hosted model or third-party assistant was used. The tests check the implementation and protocol behavior, not retrieval quality on a benchmark.
