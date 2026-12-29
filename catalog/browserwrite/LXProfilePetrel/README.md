# LXProfilePetrel

Keep a private note, nickname and next step for a profile link. When you return to that profile, click the extension to see your own note again. You can also manage the entire address book offline in a single HTML file.

[简体中文](README.zh-CN.md) · [Testing](docs/testing.md) · [Rights](RIGHTS.md) · [MIT](LICENSE)

![Address book with fictional examples and an empty note editor](docs/preview.png)

## Start with the HTML file

1. Keep `LXProfilePetrel.html` in a stable location. Double-click it to open it in a recent desktop Chrome or Edge browser. No server, account, internet connection or developer tools are needed.
2. Paste a public HTTP or HTTPS profile link. Check the matched URL. Add a nickname, note or follow-up and choose **Save note**.
3. Search by name, URL, note or task. Pick an initial, select **To follow up** to see unfinished tasks or choose a saved profile to edit. Check **Done** and save to complete a task. Use **New profile** for another URL.

The examples shown in an empty address book are fictional. Editing one is a temporary exercise. Choose **New profile** to save your own data. **Reset** asks before discarding an edited draft. **Delete** asks for confirmation and has no built-in undo.

English is the initial language. Switching to 简体中文 preserves the draft. Use **Alt + /** to find controls, Enter to focus a match, Esc to return and Ctrl + S or Command + S to save.

## Use the browser extension

1. Extract `LXProfilePetrel-Extension.zip` into a permanent folder. With the source archive you can use its `extension` folder directly.
2. In desktop Chrome open `chrome://extensions`. In Edge open `edge://extensions`. Enable **Developer mode**, choose **Load unpacked** and select the folder containing `manifest.json`. Managed browsers may disallow this.
3. Open a profile and click **LXProfilePetrel** in the extensions menu or pin it to the toolbar. A new tab shows the matching note or an empty editor with the URL filled in. Check it before saving. On unsupported pages, paste a link manually.
4. Revisit the profile and click again to edit. The extension options page also opens the address book without selecting a website.

The HTML file and the extension have **separate local stores**. To transfer saved records, choose **Export** in the first one, then **Import** in the second. Check new entries and compare both versions of conflicts. Local versions win unless you select an incoming replacement. Confirm to apply. Identical entries are skipped. Invalid data or duplicate normalized URLs within one file reject the whole import.

## What stays private

The sole extension permission, `activeTab`, temporarily exposes the selected tab when you click the action. Only its URL is used. A short-lived in-memory handoff passes it to the editor. No content scripts, website host permissions, history access, page scraping, tracking, remote scripts, publishing or synchronization. Follow-ups are a personal checklist with no alerts.

Saved records and explicit preferences use browser local storage. **Notes and JSON files are plain text.** Anyone with access to your browser profile or backup might read them. Keep sensitive information, credentials and private access links out. Closing a draft, deleting browser data, moving the HTML file, changing browser profiles or removing the extension can lose access. Export before making changes. When storage is unavailable, the editor warns you to export before closing. If another tab changes the book, copy your draft before reloading. Downloads include saved records only.

### How links match

The browser parses the URL, lowercases the host and handles default ports. Trailing slashes, ordinary anchors and common tracking fields (`utm_*`, `fbclid`, `gclid`, `msclkid`) are ignored. Protocol, path case, other query fields and their order, and routes beginning with `#/` or `#!/` are significant. No redirects are followed. A URL is not proof of identity. Reused addresses and sites that distinguish ordinary anchors or trailing slashes can lead to a misleading match. Check the link each time. A saved URL is fixed. For a changed address, save a new entry first and delete the old one after checking it.

### Backup and recovery

Version 1 JSON contains `version` and `records`. Each record has string fields `url`, `name`, `note`, `next` and boolean `done`. Limits are 500 records, 2 MiB per backup or serialized book, and 2,048 / 80 / 4,000 / 400 UTF-16 units for those four strings. Browser quotas can be lower. Export after important edits, keep a previous backup, and reimport it to recover deleted entries. When upgrading, keep the previous build and a backup until you have verified the new copy.

## Build and check

Use Node.js 22+ in the source folder. Run `node build.cjs` to rebuild the standalone file from the extension and icon, then `node --test tests/core.cjs`. Both use only Node built-ins. Browser tests additionally use Playwright and installed desktop browsers. [Full steps and evidence](docs/testing.md). Compare the downloaded files with `SHA256SUMS.txt` to check their integrity.
