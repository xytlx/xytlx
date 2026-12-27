# Verification for 0.1.0

Test date 2026-12-27. All conversations are synthetic. The desktop application was opened from a file URL in isolated, offline browser contexts.

| Environment | Result |
| --- | --- |
| Windows 11, Node.js 24.22.3 | Eight core tests and three adapter tests passed. |
| Windows 11, Edge 159.0.4402.78 | Playwright 1.62.1 passed the offline workflow. |
| Windows 11, Chrome 158.0.8127.108 | Playwright 1.62.1 passed the offline workflow. |
| macOS, other browsers and Node.js 20 | Not run. Node.js 20 is the intended minimum. |

Run from the extracted source root with Node.js. No packages are required for the build or the first two tests.

```sh
node build.cjs
node --test tests/core.cjs
node --test tests/adapter.cjs
node tests/browser.cjs LXDraftBranchlet.html msedge
node tests/browser.cjs LXDraftBranchlet.html chrome
```

Browser tests need Playwright available to Node and the named browser installed. The page argument may be an absolute path to the release HTML. To check a separate extracted adapter, set the environment variable `ADAPTER_MAIN` to its absolute main.cjs path. The default tests use the adapter in the source tree.

- Core tests cover root and middle forks, continuation, preservation of earlier replies, path-only and full-tree round trips, text mappings including hidden blank system placeholders, IDs, invalid links, cycles, type and length limits, duplicate keys and bilingual text differences.
- Adapter tests use actual child processes. They cover the initialization boundary, version fallback, ping, tool discovery, reusable structured results, split UTF-8, multiple frames, malformed and oversize input, recovery, language flags and standalone use. The transcript in each README also returned four responses and the expected a, b, m4 path.
- Browser tests check English startup under a Chinese browser locale, explicit switching and persistence, invalid and blocked settings, editing with a language change, cancellation, keyboard use, example loading, bad imports and recovery, both input formats, endpoint selection, reordering columns, downloads, draft flags, reimport and text-only rendering. The layout matrix checks viewport widths 960, 1280 and 1440 with CSS zoom factors 1, 1.25 and 2. This simulates zoom in page layout, not OS scaling.
- The optional `AXE_FILE` setting points to an existing axe-core script. Runs with axe-core 4.10.3 reported no violations on both localized examples, the draft dialog and the invalid import state. An accessibility snapshot checked names and roles. This is a limited automated check. No screen reader study, formal compliance assessment, live assistant integration or real account data was used.

To manually verify, change the third turn of the example, confirm that the previous replies remain on the original route, and check that the new route ends at a draft. Save the whole tree and reopen it. Try exporting just B and confirm no messages from the other routes are included.
