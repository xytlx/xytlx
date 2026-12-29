# LXLinkTamarisk 0.1.0 test record

Local checks on 2026-12-29 used Node.js 24.22.3, Playwright 1.62.1 and isolated headless desktop browsers. No everyday profiles, accounts or live sites were used.

| Operating system | Browser | Standalone | Unpacked Manifest V3 |
| --- | --- | --- | --- |
| Windows NT 10.0.22631 | Chrome 159.0.8154.113 | Passed | Passed |
| Windows NT 10.0.22631 | Edge 159.0.4402.78 | Passed | Passed |
| macOS | Chrome and Edge | Untested | Untested |

## Checks

- Five Node tests covered allowed URL schemes, credential rejection, resolved paths, duplicate heading labels, skipped levels, position numbering, selection, occurrence filtering before merging, distinct queries and fragments, and the candidate limit.
- The offline browser test used a local file and pasted markup, including embedded active content and external resource references. No HTTP(S) requests or page errors were observed. It covered English startup in a Chinese locale, switching in both directions, state preservation, preference reload, invalid and unavailable storage, Alt+/ search, Enter and Escape focus, UTF-8 file input, empty results, failed import recovery, user-defined bases, HTML and text downloads and reopening the searchable index.
- The extension test loaded the actual unpacked manifest in temporary profiles and triggered the browser action through the browser debugging protocol. An intercepted fixture supplied a UTF-8 document without a network connection. Checks covered temporary access, selection, full page, semantic region, hidden elements, source and heading retention, merging, both downloads, synchronization between tabs and recovery after a workspace reload. Browser store installation and managed policies were not tested.
- Additional Chrome checks covered 1440 × 900 layout, a 960 × 640 desktop window with 125% CSS zoom, dark colors, visible focus, a long unbroken label, a file over 2 MiB, invalid base input, pagination across 160 links, and cancelling or confirming sample replacement. An accessibility tree inspection and automated axe checks of the English workspace, import dialog, dark Chinese view and export dialog found no violations in the selected WCAG A/AA rules. This is a limited automated review. Screen readers and real-user usability were not tested.

## Reproduce

Use Node.js 22 or newer from the source directory. The core test and build require only built-in modules.

```sh
node build.cjs
node --test tests/core.cjs
```

For browser tests provide the Playwright package and installed desktop channels listed above. Use a clean test environment with a private writable temporary directory. Give the scripts an absolute path to the single HTML file or to the unpacked folder containing manifest.json. The following relative paths also work from the source root.

```sh
node tests/browser.cjs LXLinkTamarisk.html chrome
node tests/browser.cjs LXLinkTamarisk.html msedge
node tests/extension.cjs extension chrome
node tests/extension.cjs extension msedge
```

The test harness uses browser debugging for this temporary session only. It does not change your installed browser configuration. Test downloads and temporary profiles may remain in the test environment.

## Manual check

Open the single file. Expand **Fieldwork handbook** and verify both the first and sixteenth positions. Choose **Survey planning** and verify the later reference is excluded. Export HTML, open it offline and search for a title. Switch the interface to Simplified Chinese and check that the source strings are unchanged. For the extension, select links on a page you control, invoke the action, verify the initial selection and change the region to the entire page. Check the exported text before sharing.
