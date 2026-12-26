# Verification for 0.1.0

Local checks on 2026-12-26 used synthetic messages and independent expected bytes. The standalone file opened directly under a file URL with offline Playwright contexts. No HTTP or HTTPS requests or page exceptions were observed.

| OS | Runtime | Evidence |
| --- | --- | --- |
| Windows 11 | Node.js 24.22.3 | 14 core tests passed, built-in modules only |
| Windows 11 | Chrome 158.0.8127.108 | Desktop file workflow and axe checks passed |
| Windows 11 | Edge 159.0.4402.78 | Desktop file workflow and axe checks passed |
| macOS | Desktop browsers | Not tested |

## Repeat

From the extracted source directory use Node.js 20 or newer.

```sh
node build.cjs
node --test tests/core.cjs
node tests/browser.cjs "ABSOLUTE_PATH_TO_LXWirePetal.html" chrome
node tests/browser.cjs "ABSOLUTE_PATH_TO_LXWirePetal.html" msedge
```

Replace the placeholder with the absolute path to the standalone HTML. Browser checks require a separately available Playwright module (tested with 1.62.1) and the indicated installed browser. A trusted local axe-core script can be supplied in the AXE_PATH environment variable. Tests here used axe-core 4.10.3 with default rules on the English, Chinese and empty views. Without it the script reports that axe was skipped. These tools do not ship in the app.

## Scope

- The [official encoding guide](https://protobuf.dev/programming-guides/encoding/) supplies numeric reference cases. Field 1 with 150 gives `08 96 01`. Wrapping it in field 3 gives `1A 03 08 96 01`. Tests assert both directions and include packed varints, signed extrema, fixed-width little endian values, UTF-8, binary values, duplicate merging, unknowns, depth, size and malformed data. A seeded loop probes 2,000 additional byte buffers for bounded outcomes.
- Browser automation exercises all three examples, root selection, a real download byte comparison, a file chooser with synthetic bytes, unknown field retention on immediate download, oversized input, truncated data, recovery, formatting, undo, keyboard selection, paging, dialog dismissal and language state across reloads and new tabs. It covers invalid preferences, blocked storage and a Chinese browser locale on first launch.
- Layout checks use desktop widths of 960, 1280 and 1440 CSS pixels, CSS zoom at 125% and 200%, and a separate 720 × 450 desktop viewport for reflow. CSS zoom is a simulation. No physical macOS, operating-system zoom, assistive technology or user study is claimed. Automated checks alone cannot establish accessibility conformance or universal wire compatibility.
