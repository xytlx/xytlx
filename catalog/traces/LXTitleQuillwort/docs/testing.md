# Local testing · 0.1.0

Checked on 2026-12-29 with synthetic data on Windows 11 (build 22631), Node.js 24.22.3, desktop Chrome 158.0.8127.108 and Edge 159.0.4402.78. Browser tests use headless installations through Playwright with fresh contexts, a Chinese browser locale, offline mode and a local file URL. No macOS device, Node 22 runtime, live assistant, third-party MCP host, screen reader or real user session was tested.

## Reproduce

Run these commands from the extracted source folder with Node.js 22 or newer. The build and built-in tests need no third-party modules.

```sh
node build.cjs
node --test tests/core.cjs
node --test tests/adapter.cjs
```

For browser tests only, make Playwright resolvable by Node and use installed desktop browsers. Replace the placeholder with the full path to the standalone HTML file. No development server is involved.

```sh
node tests/browser.cjs "<absolute HTML path>" msedge
node tests/browser.cjs "<absolute HTML path>" chrome
```

Set the process variable `LXTQ_ADAPTER` to the absolute path of the extracted adapter's `main.cjs` to exercise that copy in the adapter and browser tests. Otherwise they run the source copy. The optional `LXTQ_CAPTURES` directory receives three desktop PNGs from the sample workflow. Leave it unset to skip captures.

## Observations

- Seven core checks covered session vs event identity, discarded message text, manual protection, replay, conflict decisions, rules, malformed data, 5,000 entries and size limits.
- Three stdio checks launched real child processes. They exercised initialization, tool discovery, calls in both languages, preview, search, pagination, snapshot reuse after restart, bad JSON, oversized input, protocol errors and atomic failure.
- Both desktop browsers exercised the sample, one-row selection, filtered previews, undo, paging, import failure and retry, multilingual edits, file selection, manual preservation, name conflicts, JSON downloads and reuse. They checked English fallback, language persistence, blocked storage, action search and keyboard focus. The suite also sends a browser export through stdio, merges the returned snapshot and looks up the new alias.
- The suite checks horizontal overflow at desktop widths, including 800 and 1024 CSS pixels. It exercises a long title, dark color scheme, reduced motion and forced colors. These limited automated checks do not certify conformance. The suite fails for page exceptions, console errors and HTTP(S) requests.

## Manual check

1. Open the standalone HTML. Confirm the first sample row and its editor agree. Open **Batch rename**, choose a project filter and review the protected count. Apply, then undo.
2. Open **Import sessions** and paste malformed JSON. Confirm the warning leaves the text available. Use the valid example in the README. Preview and confirm, then edit a name, add an alias and change the color.
3. Export, open a fresh tab and import the download. Import a new source title for the same ID. Search by the alias and check that the manual name remains. Check that no example rows are present.
4. Use **Alt+/**, search for an action and press Enter. Press Alt+/ again and Escape. Verify focus returns. Switch languages while typing in the editor and confirm the draft is unchanged.
