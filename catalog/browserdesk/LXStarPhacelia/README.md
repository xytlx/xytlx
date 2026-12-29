# LXStarPhacelia

Find saved GitHub repositories by combining your own tags. Review a page of links or paste a list, tag multiple projects together and take a portable shortlist with you. Your GitHub stars stay unchanged.

[简体中文](README.zh-CN.md) · [Testing](docs/testing.md) · [Rights](RIGHTS.md)

![English workspace showing the built-in sample collection](docs/preview.png)

## Double-click the offline file

Open **LXStarPhacelia.html** in a current desktop Chrome or Edge browser. No server, sign-in, extension or runtime installation is needed. The sample library is temporary. Choose **Add repositories**, paste one HTTPS repository homepage per line, select **Review links**, check the candidates and choose **Merge selected**. The same dialog accepts UTF-8 TXT lists and JSON backups.

## Read links from a page

1. Extract **LXStarPhacelia-Extension.zip** to a folder you intend to keep. The folder must contain `manifest.json`. From source, use the `extension` folder directly.
2. Open `chrome://extensions` or `edge://extensions`, enable Developer mode and choose **Load unpacked**. Select that folder. Managed devices may disallow unpacked extensions.
3. On a GitHub stars page or another ordinary web page containing repository links, click LXStarPhacelia in the browser's Extensions menu. Keep the original tab open. In the new tab, choose **Read page links**, review the candidates and merge your selection. Repeat per page. If access expires, reopen the extension from the source tab or paste the links.

## Use the library

- Select several rows and choose **Edit tags** or click the tag icon on one row. Add or remove comma-separated, case-sensitive tags. The same dialog can remove local entries. **Undo** restores the last change before leaving that library or reloading.
- Click tags in the sidebar or a row. **Match all** requires every selected tag. **Match any** accepts one or more. Narrow further by owner, repository name or tag text. Filtering clears the row selection. The header checkbox selects the current page. Click a personal repository name to open GitHub in a new tab. Sample names are illustrative and have no outgoing links.
- **Export** downloads the current library, the filtered set or the selected rows. Choose JSON to keep tags, TXT for links alone. Importing a backup merges tags by case-insensitive repository URL and keeps existing entries. Move between the HTML and extension using JSON.
- First use is English. Switch to 简体中文 in the toolbar. The choice is remembered locally where possible. Press **Alt + /**, search for an action, press Enter to focus it or Escape to return.

## Scope and privacy

Only `https://github.com/owner/repository` roots are accepted. The tool strips query strings, fragments, a trailing slash and a clone suffix. Subpages, common navigation routes and other hosts are skipped. No online check of existence, ownership or actual star status is made. Review results for omissions or false positives. The scanner prefers repository headings on stars pages and considers rendered links in the top document, including items reachable by scrolling. It does not open pages, expand controls, inspect frames or fetch additional results. Markup changes can affect recognition.

The Manifest V3 extension uses only **activeTab** for temporary access to the chosen tab and **scripting** for the requested one-time link read. It has no permanent site permission, account access, remote code or tracking. The offline file never inspects other tabs. Opening a personal repository link is a normal network navigation.

The two editions use separate local browser storage. Data and downloads are unencrypted. Back up before moving the file, changing profiles, removing the extension or clearing site data. Storage for local files depends on the browser and file location. If storage is unavailable, damaged or changed by another tab, export the current session to JSON before closing or reloading. Avoid editing the same collection in multiple tabs.

Limits are 2,000 repositories per library, 24 tags per repository, 40 characters per tag and 2 MiB per file or serialized library. Use at most 10,000 input lines. Split large imports. Preserve the original file when upgrading.

## Source

The source archive contains the standalone file, extension, tests and build script. With Node.js 22 or newer run `node build.cjs` and `node --test tests/core.cjs`. Browser automation additionally requires Playwright and installed browser channels. See [testing instructions](docs/testing.md). The app has no external runtime dependencies.

MIT © 2026 xytlx.
