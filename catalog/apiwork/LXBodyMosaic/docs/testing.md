# LXBodyMosaic 0.1.0 verification

Tested on Windows desktop on 2026-12-26 using Node.js 24.22.3 and Playwright 1.62.1. Only synthetic examples were used.

| Platform | Browser | Result |
| --- | --- | --- |
| Windows | Edge 159.0.4402.78 | Offline file workflow passed |
| Windows | Chrome 158.0.8127.108 | Offline file workflow passed |
| macOS | Desktop browsers | Untested |

Run from the extracted source directory.

```sh
node build.cjs
node --test tests/core.cjs
node tests/browser.cjs "<absolute path to LXBodyMosaic.html>" msedge
node tests/browser.cjs "<absolute path to LXBodyMosaic.html>" chrome
```

Replace the quoted placeholder with the local file path. Build and core tests need only Node.js. Browser tests require the named installed desktop browser and a resolvable Playwright module. For an additional accessibility check, set AXE_JS to a trusted local axe-core script. No test dependency is bundled.

The 12 core tests cover exact decimal parsing and equivalence, invalid JSON, duplicate and reserved keys, names, branching, edits, undo, atomic batches, array bodies, JSONL, OpenAPI subset boundaries, pointer escaping, missing versus null, typed enums, size limits, two export round trips and recursive masking.

The browser run opens a local file in a fresh offline context with a Chinese locale. It exercises English default, in-dialog switching, reopening, invalid and blocked storage, keyboard actions, duplicate rejection, error recovery, group creation, restoration, actual file input and downloaded bytes, checks, copy and undo. Clipboard writes are captured by a test double, including a denied-write case, to leave the system clipboard untouched. Native clipboard permissions were not tested.

The desktop matrix includes widths of 960, 1280 and 1440 CSS pixels, with additional 125% and 200% CSS zoom cases. These are layout simulations, not OS display scaling tests. Automated axe-core 4.10.3 checks found no violations on the sampled comparison, changes, rules, empty, mask and help states. This is not a certification or a screen-reader user study.

For a manual check, duplicate Standard delivery, set the delivery method to an unlisted value, and open Field rules. The new variant should show an enum mismatch while the original passes. Export a fixture, reopen the page and import it into a fresh group. Confirm that both bodies and the rule are present. To test recovery, enter malformed JSON and correct it without closing the editor.
