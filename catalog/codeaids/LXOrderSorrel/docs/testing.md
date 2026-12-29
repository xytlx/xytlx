# Testing LXOrderSorrel 0.1.0

## Reproduce

Use Node.js 22+ in the extracted source root. The build, parser tests and stdio tests use only Node built-ins.

```sh
node build.cjs
node --test tests/core.cjs tests/adapter.cjs
```

For desktop end-to-end tests, make Playwright available to Node and have Google Chrome and Microsoft Edge installed. Replace the quoted argument with the absolute path to the standalone HTML, including the file name. Tests launch temporary, isolated, offline browser contexts. Set `ORDERSORREL_ADAPTER` to the absolute path of an extracted adapter's `main.cjs` to target that copy when running `node --test tests/adapter.cjs`.

```sh
node tests/browser.cjs "absolute path to LXOrderSorrel.html" chrome
node tests/browser.cjs "absolute path to LXOrderSorrel.html" msedge
```

## Observed on 2026-12-29

- Windows 11 Pro 23H2, build 22631. Node.js 24.22.3. Playwright 1.62.1.
- Google Chrome 158.0.8127.108 for Windows, headless desktop, passed.
- Microsoft Edge 159.0.4402.78 for Windows, headless desktop, passed.
- Seven core tests passed. They include 100 deterministic array permutations, duplicate counts, default array order, path escaping, exact decimals and large integers, missing vs null, types, malformed documents, duplicate keys and limits.
- Two tests started the stdio process and passed. They cover initialization, tool listing, calls in both languages, structured responses, malformed requests, an oversized line and recovery.
- Both browsers opened the file offline. The automated walk-through checked a Chinese browser locale starting in English, switching both ways, state retention, language on reload, invalid and unavailable storage, action search and keyboard focus, replacing and cancelling, local file input, safe text display, error recovery, root array selection, stale rules, pagination, source location, a normalized JSON download and the report's actual content. Layout checks included 1440 × 900 and 1024 × 768 with a 125% CSS zoom check. Page requests and script errors were monitored. Browser-owned download UI is outside the page.
- The generated HTML matched after rebuilding. The English preview uses the built-in sample. Light and dark views were inspected. Keyboard navigation and selected accessible names were checked. This is not a complete accessibility audit or a study with users.

macOS, Safari, screen readers, third-party MCP hosts and Node.js 22 itself were not tested.

## Manual check

Double-click the HTML. Expect three changes and two ignored entries. Open the first change and follow its link back to the final digits of the long number. Clear the array rule and compare again to see two additional positional changes. Start a new comparison with `[1,2,1]` and `[2,1,1]`. Select the root array in the rules drawer. The result should be equivalent, with an ignored reorder. Remove a duplicate on one side and compare again. One unmatched copy should remain. Export and inspect the rule, paths and normalized texts. For the service, follow [the four messages](../adapter/README.md).
