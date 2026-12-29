# LXIdleCotinga

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Review idle background tabs in one browser window, then put selected pages to sleep while keeping their tabs open. You choose every page and confirm the list. Version 0.1.1 · [简体中文](README.zh-CN.md)

![The offline simulator showing a sample list](docs/preview.png)

## Use it with real tabs

1. Extract **LXIdleCotinga-Extension.zip** into a permanent folder. From the source archive, use the **extension** folder directly.
2. Open `chrome://extensions` in Chrome or `edge://extensions` in Edge on desktop. Enable **Developer mode**. Choose **Load unpacked**, then the folder that directly contains `manifest.json`. Managed browsers may block this.
3. In a normal window, click **LXIdleCotinga** in the extensions menu or pin it to the toolbar. A new review tab opens. The tab you started from stays protected.
4. Choose a minimum idle time (default one hour). Use **Eligible** to narrow the list. The number before the host is the tab position at scan time. The tab and globe buttons exclude one tab or an exact hostname for this review. The × next to an exclusion removes it. Search and filters can hide selections.
5. **Save unfinished work first.** Check each wanted row, choose **Review selection**, verify the full list and choose **Put to sleep**. Cancel or press Escape to go back. Results distinguish successful, skipped, failed and already sleeping tabs. Switch to a sleeping tab to reload it.

The browser may discard editable pages. **Unsaved changes can be lost.** This tool cannot detect or recover them. Reloading may require a connection or a fresh sign-in. There is no timer, tab closing, cross-window batch or automatic retry.

## What qualifies

Use a recent desktop Chromium browser with Manifest V3 and the tab last-access time API (Chrome 121 or later). Idle time is the browser's last activation time at the snapshot, not keyboard inactivity. **Refresh tabs** updates it and clears selections. Refresh also helps after a skipped tab or browser refusal. After a browser restart, reopen from the toolbar if necessary.

Only ordinary HTTP(S) background pages qualify. The review excludes the launch tab, active or highlighted tabs, pinned tabs, groups and reported split views, audible and muted tabs, internal and extension store pages, private windows, pages loading or navigating, pages marked non-discardable, and missing or invalid metadata. Muting audio does not opt a tab in. Host exclusions ignore ports and do not include other subdomains.

Immediately before each explicit discard, the extension verifies the review window, tab ID, URL, title, last activation and eligibility again. Changes can still race with the browser call. A successful return must report the same window and URL and a discarded state. Chromium can replace the numeric ID while keeping the tab. The browser controls memory savings.

## Try the offline simulator

Double-click **LXIdleCotinga.html**. The example is fictional. Click **Import list** to paste a JSON array or pick a local UTF-8 JSON file. Select eligible rows, choose **Preview plan** and **Export plan as JSON**. This page cannot access browser tabs. Output is a record for review only. It contains titles, hosts and idle minutes, omits URL paths and queries, and cannot be executed by the extension. Keep exported files private.

```json
[
  {"title":"Reading list","url":"https://books.test/chapter","idleMinutes":120},
  {"title":"Field notes","url":"https://notes.test/","idleMinutes":90,"pinned":true}
]
```

Up to 500 entries and 1,000,000 UTF-8 bytes. Required fields are title (up to 500 characters), url (1–4096 characters) and idleMinutes (integer 0–5256000). Optional boolean flags default to false in simulation only. Use active, pinned, grouped, muted, audible, loading, discarded or incognito. Unknown keys are rejected. In the example only Reading list qualifies at the default threshold.

## Permission and privacy

The sole permission is **tabs**. It allows access to sensitive tab metadata across windows, which may trigger a browser history warning. The tool requests metadata for the chosen window and rechecks selected tab IDs. It needs titles, committed URLs and pending URLs of background tabs to identify pages and avoid navigation races. A temporary activeTab grant covers only the foreground page. No host access, history API, page scripts, credential reading, telemetry or external service is used. The worker only opens the review on a toolbar click. The review keeps its working list in memory.

English is the default. Choose **简体中文** or **English** in the upper right. Only the explicit language choice is saved in local storage. The extension and file have separate preferences. A blocked storage area permits session-only switching. Clearing storage restores English.

## Build and verification

There are no runtime dependencies. Node.js 20+ is sufficient to rebuild the standalone file with `node build.cjs` and run `node --test tests/core.cjs` from the extracted source folder. See [test evidence and browser commands](docs/testing.md). To remove the extension, close the review and choose **Remove** on the browser extensions page. The standalone file can be deleted separately. There is no earlier release to migrate.

[MIT license](LICENSE) · [Rights](RIGHTS.md)
