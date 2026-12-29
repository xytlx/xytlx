# LXLinkTamarisk

Turn links from a page or selection into a searchable HTML directory or a plain-text list. Keep the source, heading paths and every matching anchor even when several labels point to one URL.

[简体中文](README.zh-CN.md) · [Test evidence](docs/testing.md) · [Rights](RIGHTS.md)

![Directory with section filters and the sample coastal atlas](docs/preview.png)

## Open a saved page

1. Double-click **LXLinkTamarisk.html** in a recent desktop Chrome or Edge browser. No installation, account or server is required. The opening directory is fictional sample data.
2. Choose **Import HTML**. Choose a UTF-8 HTML file or paste markup. Supply the original page URL for relative links, then choose **Build directory**. This URL is used for resolution only. An HTML base URL takes precedence when present.
3. Choose a heading or **Page region**, search a label, URL or heading, or narrow the results by domain. Expand a row to see every matching location. Choose **Export** and a format. Look in your browser's downloads for `Link-directory.html` or `Link-directory.txt`.

A failed import leaves the current directory intact. With no matches, choose **Reset filters**. Use **Alt+/** to find actions, Enter to focus the first match and Esc to return. **English** and **简体中文** change the controls without translating source data. English is the default.

## Capture the current page

1. Extract **LXLinkTamarisk-Extension.zip** to a folder you can keep. From the source tree you can use the **extension** folder directly.
2. In Chrome open `chrome://extensions`. In Edge open `edge://extensions`. Enable **Developer mode**, choose **Load unpacked**, then select the folder containing `manifest.json`. Only use this option if allowed by your browser policy.
3. Open an ordinary HTTP or HTTPS page. Optionally select a passage. Click **LXLinkTamarisk** in the extensions menu or on the toolbar. The directory opens in its own tab. A selection initially filters the snapshot to links it intersects. Choose **Entire page** to include the rest.
4. Export before closing or reloading the tab. Click the extension again on the original page to refresh. To remove the extension, choose **Remove** on the extensions page. Keep earlier downloads separately if you need to revert.

## What is included

- Headings H1 through H6 define a running outline. A heading includes its descendants. Regions correspond to main, article, section, nav, aside, header and footer elements. Their numbers follow source order. Outline counts cover the whole snapshot.
- Each position counts an eligible anchor with an href in document order, before URL filtering. Gaps can indicate skipped URLs. Whitespace is folded. Image alternatives, accessible labels and titles can supply missing text.
- Filtering happens before merging. Equal URLs after browser resolution share a row at their first matching position. Paths, query strings and fragments matter. Expand a row for the other labels and paths. Exports include all matching rows, even beyond **Show more links**. The HTML index searches locally. Clicking a destination opens the website.
- HTML import uses an inert template, never mounts the original markup and ignores stylesheets. Static visibility checks use markup and inline styles. For script-generated links or computed styles use the extension after the page loads. It reads the current top-level document once, including content below the fold. Hidden and collapsed content is skipped where detectable. This is a structural reading, not a pixel visibility test. Frames, shadow trees, browser pages, restricted sites and unloaded content are outside scope.
- UTF-8 imports are limited to 2 MiB. There is a limit of 5,000 candidate links, plus size, nesting and complexity guards. Split large pages into smaller snippets. URLs longer than 8,192 characters are skipped. This directory is for reading and searching. It does not import or migrate a bookmark database.

## Permissions and privacy

The standalone file uses no browser extension permissions. The Manifest V3 extension uses only **activeTab** for a temporary grant on invocation and **scripting** to read the main document. It takes a local snapshot of the page so you can change scope. There are no persistent host permissions, bookmark access, background page scans, network lookups or analytics.

Only an explicit language choice is saved locally, when available. Imported data and captures stay in the current workspace in memory. Copying a URL writes to the clipboard on request. Exports can include page titles, file names, selected anchor labels, section names and URLs with private query data. Check them before sharing. Only HTTP(S) URLs without embedded credentials are accepted. No destination is visited or rated for safety during collection.

## Build and test

Run `node build.cjs` in the source directory with Node.js 22 or later. The single file is built from the same files as the extension. Run `node --test tests/core.cjs` without dependencies. See [testing](docs/testing.md) for optional browser tests. No runtime libraries or remote assets are required.

Version 0.1.0 · [MIT](LICENSE) · Copyright 2026 xytlx
