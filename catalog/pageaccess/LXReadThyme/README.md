# LXReadThyme

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Plan a reading break from your saved pages. Mark articles as unread, in progress or read, then see which ones fit your available minutes at your own Chinese and English reading speeds.

[简体中文](README.zh-CN.md) · [Test procedure](docs/testing.md) · [Rights](RIGHTS.md)

![Offline reading list and a 15-minute plan](docs/preview.png)

## Start with the offline file

Double-click **LXReadThyme.html** in a current desktop Chrome or Edge browser. No installation, account, server or internet connection is required. Try the sample list, or choose **Add article** to paste text or select a UTF-8 .txt file. Supply a title and optionally a public URL and group. **Save article** adds to **My list**. The sample list has separate, temporary settings. Adding the sample text through the form creates an entry in your own list.

The interface starts in English, even on a Chinese system. Select **简体中文** or **English** to remember your choice locally. Titles, groups and pasted text retain their original language.

## Capture an open page

1. Extract **LXReadThyme-Extension.zip** into a permanent folder. Use the folder with manifest.json directly inside. The source archive also contains that folder as extension/.
2. Open `chrome://extensions` or `edge://extensions`. Enable **Developer mode**, choose **Load unpacked**, and select that folder. Only load trusted code where your browser policy permits it. This is an unpacked development build. See the [Chrome](https://developer.chrome.com/docs/extensions/get-started/tutorial/hello-world) and [Edge](https://learn.microsoft.com/en-us/microsoft-edge/extensions/getting-started/extension-sideloading) instructions.
3. Open a public HTTP or HTTPS article. Click **LXReadThyme** in the extensions menu or pin its icon and click it. Review the URL, counts and estimated time. Choose **Save & view list**. Opening the popup alone does not save a new article.
4. Click the icon again on a saved page to see its progress. **View in list** selects its existing entry and keeps the original counts. Click a row, then **Open page** to revisit its URL. Opening a link visits its site and may require a connection.

## Plan and update

- Click a title. **Unread** sets 0%, **Reading** starts at 50% if no partial percentage exists, and **Read** sets 100%. Use the slider or type an exact whole percentage. Assign a group and choose **Save changes**. Removal requires a second confirmation.
- Search titles, links or groups and filter by status or group. The total and **Tea break** always use the entire active list. Set the daily budget from 1 to 1,440 minutes. Press Enter or leave a number field to apply it.
- The default is 320 Han characters and 220 other words per minute. Change each rate within 1–5,000. Each article uses `ceil((Han / HanRate + words / wordRate) × (100 − progress) / 100)` minutes. The plan takes the shortest remaining articles first, preserving list order on ties. Completed items cost zero. The budget is a planning input, without a timer or daily reset.
- Counts are estimates. Each Han character counts once. Other letter and number runs count as words, allowing internal hyphens and apostrophes. Unspaced scripts, technical notation, images, language switching and uneven text difficulty affect accuracy. This is manual progress tracking.

## Transfer or recover

Use **Export** to save the active list as plain JSON. In the other window choose **Import**, select that file and confirm. Import targets **My list**. The offline file and the extension have separate local storage. New items are appended. An empty destination also receives the reading speeds and budget. Existing matches are kept unless you select the update checkbox. That option updates progress, groups, rates and budget while preserving original titles, URLs and counts. It does not propagate deletions.

URLs are normalized, fragments removed and query strings retained. Links with credentials and some sensitive query names are rejected. URL-free entries use their IDs for transfer. Review links before saving and exporting. A changed article needs to be removed and saved again to refresh its counts. Export before removing or changing installations.

## Privacy and limits

- **activeTab** gives temporary access to the tab invoked by the toolbar action. **scripting** runs packaged counting code in that tab's isolated main frame. No persistent host access, browsing history, background worker, scroll tracking, credentials, cloud service, analytics or remote code is required. No tabs permission is requested.
- Capture uses the largest eligible article by weighted text size, then a main region if no article exists, then visible paragraph or quote blocks when neither exists. It excludes common form, editable, hidden and navigation elements. It considers rendered text beyond the viewport. It cannot reliably distinguish every layout, paywall or dynamic feed. Embedded frames, internal pages and PDF viewers are unsupported. Paste text you can use if capture fails.
- Article bodies stay out of saved records and exports. Records include title, URL, counts, group, percentage and a local identifier. Links and titles can still be sensitive. Local storage and export files are unencrypted. The app makes no background network requests.
- Up to 500 articles, 240 title characters, 48 group characters, 4,096 URL characters, 1,000,000 text units per input, 1 MB per text file and 4 MB per JSON file. Huge or complex pages can be rejected. Invalid imports leave the list unchanged.
- Storage depends on browser and profile. Moving a file, removing an extension or clearing browser data may lose access. With storage blocked, use the full list in memory and export before closing. The popup cannot persist a new capture in that case. Export a backup before upgrades. To roll back, reopen the previous file or reload the previous unpacked folder and import a compatible backup. This first version supports list format 1 only.

## Build and checks

**LXReadThyme-Source.zip** contains the source, tests and original icon. Node.js 20+ is sufficient for the local build and core tests. From the extracted source folder run `node build.cjs` to rebuild LXReadThyme.html from extension files and `node --test tests/core.cjs` to run core tests. Browser checks use separate development tools described in [testing](docs/testing.md). SHA256SUMS.txt covers the three artifacts. MIT © 2026 xytlx.
