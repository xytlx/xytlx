# Verification of 0.1.0

2026-12-26. Synthetic store and hand-written invalid models only. The editor ran directly from a local file in fresh, offline Playwright contexts with a Chinese browser locale. No user profile or database was used.

| Host | Browser or runtime | Evidence |
| --- | --- | --- |
| Windows | Node.js 24.22.3 | Rebuild and 11 passing core tests |
| Windows | Chrome 158.0.8127.108 | Passed browser flow with Playwright 1.62.1 and axe-core 4.10.3 |
| Windows | Edge 159.0.4402.78 | Passed the same flow. English preview captured at 1440 × 900 |
| macOS | Desktop browsers | No physical Mac test performed |

## What was exercised

- Parsing, limits, Unicode, rejection of malformed commands, missing targets, duplicate repair, type mismatches, full and partial keys, self references, rename swaps, shortest paths, JSON and definition round trips, layout and vector output.
- Opening the single file, blank state, sample, adding and removing tables, editing fields and keys, creating links, removing and restoring a composite member, importing invalid data, correcting it, invalid UTF-8 recovery and checking downloaded JSON, text and SVG content.
- All 12 sample endpoints were compared to actual row centers and edges within one CSS pixel. Checks repeated after keyboard movement, dragging, undo, zoom and layout. Sample line paths were sampled against card interiors before and after automatic placement. Arbitrary crowded models can still overlap.
- English on a clean start, switching both ways, a preserved edit and selection, preference reload, invalid choice and blocked storage. Runtime errors and HTTP(S) requests were monitored.
- Desktop windows of 960, 1280 and 1440 pixels by 900. Equivalent layout viewports at 100%, 125% and 200% checked for document overflow and table editing. Additional CSS zoom at 125% and 200% in a 1440 × 900 window exercised language, link and import controls. This measures layout under magnification, without changing a daily browser's zoom settings.
- Unmodified automated axe rules on English and Chinese canvases, path selection and table, relationship, import and export dialogs. No reported violations in the tested states. Automated checks and a keyboard walkthrough do not establish full accessibility conformance or a screen reader test.

## Reproduce

Run from the extracted source directory. The build and core suite require Node.js 20+ only. The browser suite needs a separately available Playwright module and an installed browser matching the channel. Supply a trusted local axe-core script via the optional AXE_PATH environment variable for accessibility checks. The suite reports when those checks are skipped. SHOTS optionally names an existing output directory for the three screenshot files.

```sh
node build.cjs
node --test tests/core.cjs
node tests/browser.cjs "LXEntityThimble.html" chrome
node tests/browser.cjs "LXEntityThimble.html" msedge
```

The HTML argument can point to a separate release copy. Compare it byte for byte with the rebuilt file. Check checksums against SHA256SUMS.txt in the release folder. The source archive has one versioned top-level directory.
