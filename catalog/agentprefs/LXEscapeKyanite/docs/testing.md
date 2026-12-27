# Verification for 0.1.0

## Environment and scope

Local tests on Windows 11, 2026-12-27. Node.js 24.22.3 ran the build, browser harness and adapter. The adapter targets Node.js 20+. Node.js 20 itself was not tested.

| OS | Desktop browser | Evidence |
| --- | --- | --- |
| Windows 11 | Microsoft Edge 159.0.4402.78 | Offline file URL, isolated Playwright context, English preview, workflow, accessibility scans and layout matrix passed |
| Windows 11 | Google Chrome 158.0.8127.108 | Same offline workflow, accessibility scans and layout matrix passed |
| macOS | Desktop browsers | Not run |

No personal browser profile was used. Playwright 1.62.1 drove installed browsers in headless mode. Both ran in a Chinese locale. Desktop reflow used 960, 1280 and 1440 pixel widths, 100%, 125% and 200% equivalent CSS viewports with corresponding device scale factors via CDP. These are emulated zoom conditions. Browser menu zoom, hardware screen readers, external assistant clients and other operating systems were not tested.

## Reproduce

In the unpacked source folder, use Node.js with its built-in modules.

```sh
node build.cjs
node --test tests/core.cjs
node --test tests/adapter.cjs
```

- Eight parser and comparison tests cover original spans, nested and escaped keys, Korean, Chinese, emoji and surrogate pairs, control characters, combining marks, gaps, invalid or truncated syntax, document limits, a long comparison, stale candidates and isolated repairs. The generated fixture loop compares 260 strings against the JavaScript JSON decoder.
- Five adapter tests spawn actual processes, including a live stream with the input left open. They cover negotiation, initialized notification, ping, discovery, tool data, invalid UTF-8, malformed and oversized frames, out-of-range indexes, unknown tools, recovery and bilingual CLI behavior. To test a separate adapter extraction, set KYANITE_ADAPTER to its main.cjs absolute path.
- One manual protocol check can use the four lines in [the adapter guide](../adapter/README.md). The notification receives no response. The selected value contains the literal backslash and n, with the first mismatch at decoded column 2.

The optional browser harness needs a resolvable Playwright package and the corresponding installed browser. Replace the path argument with the absolute path of the standalone page.

```sh
node tests/browser.cjs "ABSOLUTE_PATH_TO_LXEscapeKyanite.html" msedge
node tests/browser.cjs "ABSOLUTE_PATH_TO_LXEscapeKyanite.html" chrome
```

The harness checks cold start, examples, language retention in a reopened page, invalid and blocked storage, keyboard navigation, source selection, two-line input, ruler layout, repeated escape selection, two separate confirmations, cancel, undo, downloaded bytes, reset protection, malformed JSON, long values, size limits, script errors and network requests. All examples are synthetic. The local run enabled KYANITE_AXE with a separately provided axe-core script and checked the default, review, Chinese and error states without disabling rules. No violations were reported in these scans. They do not establish full accessibility conformance. KYANITE_SHOTS optionally specifies an existing output folder for the three screenshots.

The checks run locally on demand. No hosted workflow or dependency installation is required to use the page or adapter.
