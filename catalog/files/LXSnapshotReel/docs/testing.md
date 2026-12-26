# Testing LXSnapshotReel 0.1.0

## Rebuild

Extract the source archive. Open a terminal in the directory containing `build.cjs`. Node.js 24 was used for verification. Building and running the core tests require no downloaded packages.

```sh
node build.cjs
node --test tests/core.cjs
```

The build reads the checked-in UTF-8 sources, icon and license and writes `LXSnapshotReel.html` using LF endings. Run the build in a disposable checkout if you want to keep a modified local HTML file. Compare the resulting SHA-256 to the HTML line in the release checksum file.

## Browser checks

Use an environment with Playwright available to Node and the desired desktop browser installed. Point `AXE_PATH` to a local axe-core script to enable accessibility checks. Leave `SCREEN_DIR` unset unless you want to write three screenshots to an existing empty directory. These optional tools are external to the application. From PowerShell in the project root run

```powershell
node tests/browser.cjs "$PWD/LXSnapshotReel.html" msedge
node tests/browser.cjs "$PWD/LXSnapshotReel.html" chrome
```

The first argument can also point directly to the downloaded release HTML. A successful run prints the channel, version and number of accessibility audits. Zero audits means axe was not supplied.

## Verification scope

| System | Browser | Coverage |
| --- | --- | --- |
| Windows 11 | Edge 159.0.4402.78 | Local file, offline browser context, both languages, four viewports |
| Windows 11 | Chrome 158.0.8127.108 | Local file, offline browser context, both languages, four viewports |
| macOS | Desktop browsers | Untested |

Playwright 1.62.1 exercised 1440×1000, 1280×850, 960×720 and 720×500 CSS pixels. The last size models the available layout area of 1440×1000 at 200% zoom. This is a viewport check. Browser zoom controls and physical displays were not tested. Axe-core 4.10.3 was supplied for ten states per browser. Automated checks cannot establish complete accessibility.

- Start in a fresh Chinese-locale context. Confirm English, keyboard navigation, language changes, preservation of open evidence, reload, a second tab, invalid preferences and blocked storage.
- Open the guide, download and import the CSV example, cancel and confirm a reset. Choose exact paths with search, including a no-results case. Check sorting, sidebar jumps, chart navigation and horizontal overflow.
- Load ten generated CSV inventories out of order. Replace content without changing file size or modification time. Keep identical basenames separate across folders. Check missing, unconfirmed, disappeared and returned states. Download JSON and CSV, checking original fields, source IDs, localized labels and formula escaping.
- Load synthetic restic-style node lines with an index, old and new field names, different hosts and an index without lists. Check filtered and confirmed coverage. Reject malformed batches, invalid UTF-8 and empty files without losing the existing view.
- Test quoted paths, timestamp offsets and nanoseconds, duplicate entries, zero sizes, conflicting evidence and snapshot count boundaries with the core suite.

All inputs are generated for tests. No real backup repository was accessed. No recovery, live backup command, remote distribution or operating system installation is part of these tests.
