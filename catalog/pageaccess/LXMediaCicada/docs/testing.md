# Testing LXMediaCicada 0.1.0

## Local evidence

Tests ran on Windows 11 build 22631, Node.js 24.22.3 and Playwright 1.62.1. The core suite passed six cases. Browser tests used headless installations of the following desktop browsers with fresh isolated contexts.

| Operating system | Browser | Standalone file | Unpacked MV3 |
| --- | --- | --- | --- |
| Windows 11 | Chrome 158.0.8127.108 | Pass | Pass |
| Windows 11 | Edge 159.0.4402.78 | Pass | Pass |
| macOS | Chrome, Edge | Not tested | Not tested |

- Core tests exercise UTF-8, BOM, line endings, malformed files, overlap boundaries, VTT notes and identifiers, simultaneous starts, sorting, movement between cues, export and permissions.
- The studio tests open a file URL offline, play the silent film and a chosen local video, drag and keyboard-seek, toggle captions, search, inspect download contents and recover from broken video and subtitle files. They cancel a destructive replacement and check the previous work. A Chinese browser locale starts in English. Language persistence, invalid values, storage failure, accessible names and data retention are exercised.
- Both languages were checked for horizontal overflow at 960, 1280 and 1440 CSS pixels with 100%, 125% and 200% CSS zoom. The optional local axe-core check found zero violations on the two tested studio states in both browsers. These are scoped automated checks, not a full accessibility certification or screen reader test.
- The extension suite loads an unpacked directory via the browser CDP session and triggers the actual toolbar action on a tab target. All web requests use an intercepted synthetic page with ranged WebM responses. It checks two video elements, a second untouched tab, a pre-existing text track, play/pause, timing, plain-text handling of tag-like input, removal, repeated activation, panel position, collapse, a removed element, a generated live stream and a restricted browser page. Language fallback includes a simulated storage failure inside the isolated test context.
- A concurrent verification run timed out once waiting for the first Chrome panel. The identical extension passed two standalone reruns. The harness now checks that the toolbar listener has registered before triggering the action. The cause of the timeout was not established.
- No third-party streaming site, operating system file picker, managed browser deployment, extension store or protected player was tested. All film and subtitle inputs were created for this project.

## Reproduce

From the extracted source root, with Node.js 20+ installed, run the following. The first two commands need no third-party modules.

```text
node build.cjs
node --test tests/core.cjs
node tests/browser.cjs "/absolute/path/to/LXMediaCicada.html" chrome
node tests/browser.cjs "/absolute/path/to/LXMediaCicada.html" msedge
node tests/extension.cjs "/absolute/path/to/unpacked-extension" chrome
node tests/extension.cjs "/absolute/path/to/unpacked-extension" msedge
```

Browser tests require Playwright resolvable by Node, both desktop channels and CDP support for Extensions.loadUnpacked and Extensions.triggerAction. Point to the folder directly containing manifest.json. The extension tests only enable test debugging in temporary browser profiles and leave them on disk. LX_PROFILES can point at an existing temporary parent directory. Never select a daily profile. LX_AXE optionally points to a trusted local axe.min.js for the studio scan. LX_SHOTS optionally names a separate, existing directory for screenshots.

For a manual check, open the HTML, choose Play, click a line and change the offset. Switch languages without losing timing. On a regular page open the extension, pick a video, select your file and close the panel. Check that the original source and track selection remain intact.
