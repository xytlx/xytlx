# LXTabSamara

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Stage links from a selection or a text list. Review each destination, choose the order and open one new tab when you are ready. Nothing in the queue loads ahead of you.

[简体中文](README.zh-CN.md) · [Test evidence](docs/testing.md) · [MIT](LICENSE)

![The empty reading shelf and input controls](docs/preview.png)

## Start with a list

Double-click **LXTabSamara.html** in a current desktop Chrome or Edge browser. No installer, server or account is needed. Paste one HTTP or HTTPS address per line, choose **Review links**, then **Add to queue** and **Open next**. Use **Try a sample page** for a local example. Its links point to real sites. Organizing works offline. Visiting a website requires access to it.

## Start from a web page

1. Extract **LXTabSamara-Extension.zip** into a folder you can leave in place.
2. Open `chrome://extensions` or `edge://extensions`. Turn on **Developer mode**, choose **Load unpacked**, and select the folder containing `manifest.json`.
3. Highlight a range of links on a regular web page and click **LXTabSamara** in the extensions menu. Without a selection, pick links manually. Check the addresses, add your choices and open the first link. Return to the queue tab to continue.

Each invocation creates a fresh workspace. Only top-level HTML anchors are collected. Embedded frames, shadow trees, script-only controls and protected pages may be inaccessible. Paste addresses as a fallback. The offline edition cannot inspect other pages. To uninstall, remove the extension in the browser's extensions manager. Export work before updating or removing it.

## Reading controls

- Filter by exact host. **Add to queue** takes the checked links in the current view. Arrows move pending items. **Reverse** reverses pending links only.
- **Skip** advances without browsing. **Undo** returns the last opened or skipped link to the front. It never closes the tab. If a pop-up is blocked, allow it and retry. A created tab counts as opened even if its site is down. Undo and open again to retry that site.
- Paste a base URL for relative paths or import a UTF-8 TXT list. The extension uses the document base. URLs are normalized before deduplication. Fragments and queries remain distinct. Credentials in the URL authority are rejected. Review the actual address since a page title may be misleading.
- Up to 2,000 input entries and 500 distinct destinations per queue, 2,048 characters per normalized URL and 160 per page label. File size is capped at 4 MB, with a 2 million character limit for text lists.
- **Export** saves the pending order, titles and progress as readable JSON. **Import file** restores that snapshot. Unadded drafts and checkbox selections are excluded. Keep exports private. Full URLs can contain sensitive query strings.
- **Clear** asks first and clears the current workspace. Reloading or closing also discards it. Files you exported and browser history of actual visits remain under your control.

## Permissions and privacy

The extension uses **activeTab** for access granted by a toolbar click and **scripting** for one isolated read of the selected page. No site-wide access, history, bookmarks, persistent content scripts, telemetry, remote assets or background visits. The service worker opens the work tab. Existing tabs are left alone. The HTML file does not need extension permissions.

English is the default. Choose **简体中文** or **English** directly. Each edition remembers only that explicit language preference locally if available. Browser prompts may use the browser language. Links, imported content and the JSON schema stay unchanged.

## Source and verification

Version 0.1.1. Use Node.js 20+ from the extracted source folder. Run `node build.cjs` to rebuild the root HTML from the extension resources using built-in modules. The icons and illustration are included. Run `node --test tests/core.cjs` without dependencies. See [testing](docs/testing.md) for the optional Playwright checks and coverage limits.

[Rights and compatibility](RIGHTS.md)
