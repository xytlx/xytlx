# Test evidence for 0.1.0

Local verification on 2026-12-27 used Windows NT 10.0.22631, Node.js 24.22.3, Playwright 1.62.1 and optional axe-core 4.10.3. Synthetic data only. No public repository, browser profile, live model or assistant account is needed.

## Reproduce

From an extracted source folder with Node.js 20 or later, run the following commands. The first three require no installed packages. The browser harness requires Playwright resolvable by Node and the named browser installed separately.

```sh
node --test tests/core.cjs
node --test tests/adapter.cjs
node build.cjs
node tests/browser.cjs "/absolute/path/to/LXReviewSedge.html" chrome
node tests/browser.cjs "/absolute/path/to/LXReviewSedge.html" msedge
```

Replace the path with the absolute path to the generated or distributed page. To test the standalone adapter with the same subprocess tests, set the environment variable `SEDGE_ADAPTER` to its extracted main.cjs path. Set `SEDGE_AXE` to an existing local axe.min.js to include the accessibility checks. Set `SEDGE_SHOTS` to a writable test directory to capture the English example, post-merge plan and Chinese synthetic session. Use a new directory, as these three PNG names are reused.

## Results

- Core passed 10 tests. They cover exact identities, original evidence, overlapping lines, mixed severities, Unicode, explicit partitions, excluded items, recomputed round history, missing files, guard limits, boundaries, path validation and escaped Markdown.
- Four subprocess tests passed against the CLI and stdio service. They include incremental framing, split UTF-8, negotiation, notifications, ping, discovery, tool calls, cumulative input, protocol errors, localized errors, oversized frames and recovery. Documentation examples were also sent through the real entry point.
- Windows desktop Edge 159.0.4402.78 and Chrome 158.0.8127.108 passed on a local file URL with isolated offline contexts. Tests used a Chinese browser locale, English first use, live language changes, preference reload, invalid and blocked storage, keyboard entry and Escape, sample selection, insert and undo, filter, adjudication, merge, split, stop criteria, malformed JSON correction, file import, manual entry and real downloads. A saved JSON was reopened and compared with its earlier report. No page errors or remote resource requests were observed.
- Layout checks used 960, 1280 and 1440 CSS pixel widths, plus equivalent 125% and 200% desktop reflow via viewport and device pixel ratio emulation. This does not exercise the browser zoom menu. The preview uses 1440 × 940. The axe checks found no violations in the five tested states per browser. Automated checks do not establish full accessibility conformance.

macOS, Safari, assistive technology, Node 20 specifically, third-party assistant applications and remote downloads were not tested. This is a first release. Keep original inputs and a saved session before changing versions.
