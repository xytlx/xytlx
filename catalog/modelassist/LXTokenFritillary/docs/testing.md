# Testing 0.1.0

Local test date 2026-12-29. Windows 11 Pro (build 22631), Node.js 24.22.3, Playwright 1.62.1. All inputs were synthetic.

| Environment | Observed result |
| --- | --- |
| Node.js | 11 core tests and 4 stdio tests passed. The latter launched the adapter as a subprocess. |
| Windows Chrome 159.0.8154.113 | Offline file workflow passed in a fresh headless desktop context. |
| Windows Edge 159.0.4402.78 | Same workflow passed with the installed browser channel. |
| macOS, Node.js 22, other browsers and third-party MCP clients | Not tested directly. |

The core suite checks time and count order, shared timestamps, zero growth, end flushing, rate denominators, gap equality, one arrival, text privacy, Unicode, upper limits, and report replay. The stdio suite exercises initialization, tool discovery, ping, both languages, real calculations, malformed frames, oversize recovery, invalid arguments and method errors.

The browser test starts with a Chinese browser locale and verifies English first use, language persistence and fallback, disabled storage, keyboard search, accessible names, chart modes, stall filtering, canceling replacement, file import, input validation and recovery, both downloads, and JSON replay. It checks for page errors, attempted HTTP traffic and horizontal document overflow at desktop widths including a CSS zoom check. The preview is a 1440 × 900 browser capture of the built-in sample. Optional axe-core 4.10.3 checks on the English and Chinese result views reported no violations under the tested WCAG 2.0/2.1 A and AA tags. These checks do not establish full accessibility conformance. No screen-reader user study was conducted.

## Reproduce from source

Use Node.js 22 or newer. The first two commands require only Node.js. The last two require a resolvable Playwright package and installed Chrome and Edge. Use the full path of a standalone page as the first argument when testing an external copy.

```sh
node build.cjs
node --test tests/core.cjs tests/adapter.cjs
node tests/browser.cjs LXTokenFritillary.html chrome
node tests/browser.cjs LXTokenFritillary.html msedge
```

To test an extracted adapter set LXTF_ADAPTER to the directory containing main.cjs. For an optional accessibility pass set AXE_JS to a trusted local axe.min.js file. No test dependencies are bundled.

## Manual cross-check

1. Open the page offline. The token sample has a 342 ms first wait, 137 output tokens and two gaps of 820 and 650 ms. Set the threshold to 700 ms and measure again. Only the 820 ms gap remains flagged.
2. Paste the small CSV in the English guide, set 500 ms and measure. Look for 225 ms, 18 tokens, one stall and a peak of 32 tokens/s. The third interval is 500–1250 ms with three new tokens, or 4 tokens/s.
3. Change the last cumulative count to 1. A validation error should leave the input editable. Restore 18 and rerun. Export JSON, reopen it and compare the results. Confirm CSV has four data rows.
4. Switch to the text sample. Verify character units, switch languages and confirm the raw event fragments are unchanged. Reload to check the selected language when storage is permitted.
