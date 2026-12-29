# LXHistoryPipit

Save a chosen period of browser visits before it expires, then search and combine those records offline. Keep repeated visits with their individual timestamps. [简体中文](README.zh-CN.md)

![Offline reader showing a sample month and visit list](docs/preview.png)

## Try it

Double-click **LXHistoryPipit.html** in a desktop browser. The first screen uses fictional data. Pick a marked day or type in the search field. **Open snapshots** accepts one or more JSON files made by this tool. To start a new archive from browser history, load the extension below.

English is the default. Choose 简体中文 or English in the toolbar at any time. Press **Alt+/** to find an action, type a few letters and press Enter to move focus. Escape closes the dialog.

## Save your own visits

1. Use a recent desktop Chrome or Edge with Manifest V3 and local visit reporting (Chromium 115+). Extract **LXHistoryPipit-Extension.zip** into a folder you will keep. In the source package use the existing `extension` directory.
2. Open `chrome://extensions` or `edge://extensions`. Turn on Developer mode, click **Load unpacked** and select the folder containing `manifest.json`. Managed browsers may prohibit unpacked extensions.
3. In the Extensions menu click **LXHistoryPipit**. Click **Read history**. Select both dates and enter domains without paths or wildcards, for example `example.org, example.net`. Blank includes all eligible sites. A domain covers subdomains. Exclusions win. Add private hosts here before reading.
4. Leave query removal on unless the query is essential. Click **Allow & read visits** and approve the browser request if prompted. Keep this tab open until the read finishes. On refusal retry or open a saved file.
5. Review the list and select **Export snapshot → Download JSON**. Check the browser's Downloads folder. Only matching visits across all pages are saved. Clear filters first to save the complete workspace. Repeat before older visits expire.

## Work with snapshots

Open files in either interface. Personal data replaces the initial sample. Further reads and file batches merge with the current workspace. Duplicate URLs with the same epoch millisecond keep the first record. Other visits remain separate. Query removal can collapse additional duplicates. Sample exports are marked and kept apart from personal files. Clear the view after saving to start fresh.

Calendar marks represent all loaded days. The chart and list show filtered results in the current local time zone. Bars count visits and points count distinct hosts per interval. Select a visit to see its time and copy the URL. No pages are opened automatically. Search covers titles and URLs. The browser may supply its latest title for a page, even for an earlier visit.

## Privacy and limits

- The standalone file has no browser history access. The extension requests only the optional `history` permission after a click. The browser grants broad history access. The application uses only search and visit lookup. It never adds, removes or monitors visits. No site access, page injection, background collection, uploads, remote assets or analytics.
- The browser returns date-range candidates that may include other hosts. The extension checks domains locally before asking for each eligible URL's visit times. It keeps only visits explicitly marked local and in the selected days, including both endpoints. It requests revocation after each read. If the browser crashes during reading or revocation fails, check extension permissions or remove the extension.
- Only HTTP(S) pages qualify. Credentials, IP addresses, local names and common sensitive host or path patterns such as login, mail, banking and payment pages are skipped during capture. These heuristics can miss sensitive content or skip wanted pages. Fragments are always removed on capture. Query removal does not clean titles or paths. Review existing snapshots separately. New capture rules do not change earlier records.
- The session stays in memory. Only an explicit language preference uses local storage when available. Browser storage, download records and native date controls depend on the browser. **Exported JSON is plain text.** Use a private folder. Browser history clearing and extension removal do not erase your files.
- Export before closing. This tool cannot recover expired or deleted visits, extend native retention or run automatic backups. Coverage depends on what the browser reports. Up to 100 files and 32 MiB per batch, 50,000 visits per file and workspace, 32 MiB serialized workspace. Very dense periods may require smaller batches. Invalid batches leave previous data intact.
- Files use `LXHistoryPipit/1` with a `visits` array of `url`, `title` and `at` (Unix milliseconds). The URL and title length limits are 8,192 and 2,048 characters respectively. Captured titles are clipped to that limit. Use the original files for rollback.

## Development

No server, account, runtime install or package manager is needed to use either interface. With Node.js 22+ run `node build.cjs` and `node --test tests/core.cjs`. [Browser checks and limitations](docs/testing.md) cover Playwright and manual verification. To uninstall, save any open work, remove the extension from the browser and delete unwanted local files.

[MIT license](LICENSE) · [Rights and compatibility](RIGHTS.md)
