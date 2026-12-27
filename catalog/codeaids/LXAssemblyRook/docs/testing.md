# Testing 0.1.0

Checked on Windows 11 x64, 2026-12-27, using Node.js 24.22.3. Node.js 20 is the minimum target. It was not a separate test environment.

| Platform | Desktop browser | Evidence |
| --- | --- | --- |
| Windows 11 | Chrome 158.0.8127.108 | Offline local file, real controls, review downloads and imports, adapter subprocess, layout checks and preview |
| Windows 11 | Edge 159.0.4402.78 | Same offline interaction and layout tests |
| macOS | Desktop browsers | Not run |

From the extracted source directory run the following commands. The build uses Node built-ins and replaces the generated HTML in that directory.

```sh
node build.cjs
node --test tests/core.cjs
node --test tests/adapter.cjs
node tests/browser.cjs "/absolute/path/to/LXAssemblyRook.html" msedge
node tests/browser.cjs "/absolute/path/to/LXAssemblyRook.html" chrome
```

Use the actual HTML path. Browser tests need a separately available Playwright (tested with 1.62.1) and the named installed browser. Set `AXE_FILE` to an available axe-core script to repeat the automated accessibility checks. Set `ROOK_ADAPTER` to an absolute extracted adapter entry path to test that copy.

- Seven core tests cover both sides, multiple hunks, Git path quoting and prefix pairs, new/deleted files, EOF flags, whitespace, invalid data, size limits, ranges, Markdown, saved JSON and anchor drift.
- Three adapter tests launch real Node processes. They check JSON-RPC framing including a split UTF-8 character, initialization, version fallback, ping, discovery, both tools, malformed and oversized input, recovery, bilingual output, help and CLI conversion.
- The isolated browser starts offline with a Chinese locale and no stored preference. The test checks English first use, explicit switches, persistence, invalid and inaccessible storage, example navigation, filters, error recovery, keyboard and drag selection, draft protection, reply, resolution, reopening, save/load, rebinding and exported JSON. A saved download goes through an actual adapter process, then a changed line is checked for quarantine. No HTTP requests or page errors were observed.
- Desktop widths 960, 1280 and 1440 were checked at their normal and reduced CSS viewports corresponding to 125% and 200% zoom. Additional root CSS zoom checks verify footer and handoff reachability at 125% and 200%. These are layout simulations. Browser chrome and OS display scaling were not changed.
- axe-core 4.10.3 reported no violations on the tested English and Chinese example views, load error, empty thread list, comment editor and handoff dialog. The test also inspects accessible button names. This is a limited automated check. No screen reader or participant study was run.

No installation into a personal browser profile or connection to an external assistant account is needed.
