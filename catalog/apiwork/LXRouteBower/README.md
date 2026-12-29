# LXRouteBower

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


[简体中文](README.zh-CN.md)

Reorder requests in a local collection, keep sequence-sensitive steps in place and preview the result before exporting. Copy selected requests into a second collection as independent snapshots. Version 0.1.1 works offline in one HTML file.

## Start

Double-click **LXRouteBower.html** in a current desktop Edge or Chrome browser. JavaScript must be enabled. The page needs no installation, server, account or network access.

1. Start in the built-in **Orders** folder. Click **Preview sort**, follow the lines from old to new positions, then **Apply order**. Use **Undo** to restore the previous order.
2. Use **Import JSON** to add one or more synthetic v2.1 collections. Select a folder on the left. Click **Masked** to reveal imported names and paths only when appropriate. The built-in samples always display their names.
3. Use **Export JSON** and confirm the download for each changed collection. The download contains the entire active collection. Keep your original file.

![Offline workspace with synthetic requests](docs/preview.png)

## Working with order and snapshots

- The tree count includes descendants. The table shows direct children. Each sort affects all movable requests in the current folder. Checkboxes select requests for copying.
- Choose Name, Path, Method or Alias and either direction. The comparison uses English natural ordering, ignoring case and accents. Equal keys stay in input order even when descending. Use the pencil to set a session-only alias. A blank alias uses the name.
- Path uses the structured URL path when available, otherwise a best-effort path from the URL string, excluding query and fragment. Variables remain unresolved. A missing method uses GET.
- Lock a row to keep its position. Subfolders keep their slots. Other requests can cross a fixed slot. Lock a whole folder to protect its subtree. For precise placement, click or drag a handle, or focus it and press an arrow key (up or down). Review before applying.
- Select requests in one folder, click **Copy to…**, choose another collection or folder and preview the snapshot. The copies append in source order. Request fields and IDs are retained. Review duplicate IDs and references. Inherited settings and collection variables stay behind. The copies have no live link to the source.
- Undo covers the latest 60 edits across the workspace, including locks, aliases, order and snapshots. Reset restores both samples. Export before resetting, reloading or closing the tab.

## File and privacy limits

Use only synthetic files you are allowed to process. Never load real tokens or private data. The app reads files you select, keeps document state in memory and never sends requests, follows embedded links or runs collection scripts. The script warning uses static event and flow markers. It can miss dependencies or flag comments. Review the sequence yourself.

**Masking affects the display only. The exported JSON retains original values, including any private fields, scripts and unknown properties.** Headers, bodies and query parameters are omitted from the request table. Language starts in English. Choose English or 简体中文 at any time. Only an explicit language preference is saved when local storage is available. Browser download and history settings still apply.

Supported input is a UTF-8 subset of Postman Collection v2.1. It needs `info.name`, a standard v2.1.0 collection schema URL and an `item` array. Named items are folders with `item` or requests with a string or object `request`. This is a structural reader with no full schema verification. Each collection is limited to 4 MiB, 2,000 entries and 96 levels of JSON nesting. Eight collections fit in the workspace, including the two samples. Duplicate JSON keys and ambiguous items are rejected. An invalid batch leaves the workspace intact.

Export preserves the hierarchy and unknown data fields. Whitespace, escaping and object key order may change. Locks, aliases and selection are excluded. Use a recent browser supporting JSON source context and raw numeric JSON. Keep previous originals for rollback.

## Source and checks

Download the single HTML for normal use. **LXRouteBower-Source.zip** contains source, documentation and tests. **SHA256SUMS.txt** lists the two file digests. For development use Node.js 24. Run `node build.cjs` in the source root to regenerate the HTML using only built-in modules. Run `node --test tests/core.cjs` for core checks. See [test evidence](docs/testing.md) for browser requirements, reproduction and coverage.

[MIT license](LICENSE) · [Rights and compatibility](RIGHTS.md)
