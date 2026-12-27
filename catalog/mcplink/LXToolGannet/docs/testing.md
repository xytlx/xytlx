# Verification for 0.1.0

Tested on Windows 11 Pro 10.0.22631 with Node.js 24.22.3. Both desktop browsers were run headless through Playwright 1.62.1 with disposable profiles. The app was opened as a local file offline.

| Environment | Checks |
| --- | --- |
| Microsoft Edge 159.0.4402.78 | Sample, Chinese and English, keyboard, manual JSON import, invalid and incomplete input, multiple files, empty state, append, search, filters, selection and downloads passed. |
| Google Chrome 158.0.8127.108 | Same scenarios passed. |
| Both browsers | Widths 960, 1280 and 1440, CSS zoom 100%, 125% and 200%. Separate 1440×900 windows verified native zoom at 125% and 200% with measured device pixel ratios. No horizontal document overflow in these checks. |
| Both browsers with axe-core 4.10.3 | No reported violations on the initial, expanded, Chinese, import, error and empty views tested. This is an automated check, not certification. |
| Node.js | 16 core checks and 5 adapter checks passed. Includes a 3,642-tool catalog, out-of-order pages, source collisions, schema preservation, process-level JSON-RPC and CLI calls, bounded inputs and recovery. |

The browser tests open the exported selection in the Node adapter and compare the original and retrieved definition. They check language retention across reloads, invalid preferences and inaccessible local storage, and fail on unexpected HTTP(S) requests or page errors. The automated client is local. No live assistant account, upstream service, screen reader, macOS hardware or other Node version was used.

## Repeat from an extracted source archive

```sh
node build.cjs
node --test tests/core.cjs
node --test tests/adapter.cjs
node tests/browser.cjs "<absolute path to LXToolGannet.html>" msedge
node tests/browser.cjs "<absolute path to LXToolGannet.html>" chrome
node tests/zoom.cjs "<absolute path to LXToolGannet.html>"
```

The build and Node tests only need Node 20+. Browser tests require the named browsers and a resolvable `playwright` module. The zoom test uses both browsers with fresh temporary profiles. Set `LX_AXE` to a trusted local axe-core script for optional automated accessibility checks. Set `LX_ADAPTER` to an extracted adapter's `main.cjs` to test that copy. To capture the three views, set `LX_SHOTS` to an existing empty directory. All fixtures are synthetic.

For a manual round trip, inspect the two `find` entries in `adapter/sample.json`. Export only Desk and confirm that the resulting file gives a single `find` with required field `term`. Break the next cursor in a copy and check that import stops without losing the prior selection.
