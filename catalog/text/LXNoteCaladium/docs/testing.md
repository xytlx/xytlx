# Verification for 0.1.0

Tested on Windows 11 (build 22631) with Node.js 24.22.3 and Playwright 1.62.1. The separate desktop checks used installed Google Chrome 158.0.8127.108 and Microsoft Edge 159.0.4402.78, headless with offline browser contexts. macOS, Safari, assistive technology and third-party MCP hosts were not tested.

## Reproduce

From the extracted source folder, use Node.js 22 or later. The build, engine and adapter use only built-in modules.

```sh
node build.cjs
node --test tests/core.cjs
node --test tests/adapter.cjs
```

With Playwright available to Node and the two desktop browsers installed, run the following commands. Replace the path with the absolute path to the HTML file under test. No local server is involved.

```sh
node tests/browser.cjs "C:/Tools/LXNoteCaladium.html" chrome
node tests/browser.cjs "C:/Tools/LXNoteCaladium.html" msedge
```

To exercise a separately extracted adapter, pass its directory as the first argument to `node tests/adapter.cjs`. The test starts an independent Node process and checks its JSON-RPC responses.

## Evidence

- Nine engine checks passed. They cover group selection, repeated citations, protected IDs, collisions, unreferenced definitions, empty notes, escaped marks, code, indented paragraphs, UTF-8 BOM, CRLF, mixed labels, repeated passes and size limits. The permutation test repeats 30 arrangements.
- Three stdio checks passed. They cover initialization, notifications, tool discovery, analyze and apply, text and structured results, language choice, oversized lines, recovery and errors.
- In both desktop browsers the sample showed five references and five definitions. Selecting both groups yielded three definitions including one unused note. The downloaded Markdown and JSON map were read back. The suite also checks custom input, inert markup, invalid UTF-8 recovery, a Chinese filename, line selection, keyboard search, choices across languages, reload, invalid preferences and unavailable storage. No external requests or page errors were recorded.
- The desktop layout was checked at 1440 × 900 and 1000 × 720, including a 135% CSS zoom check at the smaller size. An additional local automated accessibility scan in Chrome covered the initial page, results, Chinese issues, dark theme, editor, search and help. No violations were reported in those snapshots. This does not establish full conformance.

## Manual check

1. Open the page, choose **New draft** and paste the example below. Select **Review notes**.
2. Check the one match. Open **Issues** and follow the missing reference to its line.
3. With numbering enabled, preview the new draft. Both real citations should become `[^2]` because `[^1]` is reserved. The inline code and indented text should remain intact. Return to the original to verify that both source definitions are still there.

```md
Rock[^a] and sand[^b]. Missing[^1]. Code `[^a]`.
[^a]: Station log
    Day two
[^b]: Station log
    Day two
```
