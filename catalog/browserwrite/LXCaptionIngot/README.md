# LXCaptionIngot

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Name a batch of screenshots and get a working Markdown note plus its image folder in one ZIP. The optional browser extension can insert the same relative links at a web note's caret.

[简体中文](README.zh-CN.md) · [Testing](docs/testing.md) · [MIT](LICENSE)

![Offline workbench with example link](docs/preview.png)

## Start offline

1. Double-click **LXCaptionIngot.html** in a recent desktop Chrome or Edge browser. No account, server or installation is required.
2. Paste your own screenshot with Ctrl+V or ⌘+V, drop files, or choose images. **Try 3 sample images** creates an editable sample set.
3. Check the name and link previews. Choose **Save images + Markdown (.zip)** and unzip into an empty folder. Open `links.md` or copy the links to your note. Keep the exported image folder beside the note at the exact relative path shown.

For example, title `capture`, date `2026-12-27` and start number `1` produce `![capture 001](images/capture-2026-12-27-001.png)`. Each image has an optional description field. **Save .md** exports only the Markdown. Copying links does not save images.

Open **Check against existing names** and paste one name per line to skip collisions. Only the final filename is compared, ignoring case and normalizing Unicode to NFC. The tool never scans the destination. Inspect the folder before moving files. Changing the title, date, order through removal or reserved names can renumber images. Export again after changes.

## Use with a web note

Extract **LXCaptionIngot-Extension.zip**. In `chrome://extensions` or `edge://extensions`, enable Developer mode, select **Load unpacked**, then choose the extracted folder containing `manifest.json`. Leave this folder in place.

Place the caret in an ordinary editable multiline note on an HTTP(S) page. Click the extension icon. In the separate window add images, save the ZIP and check the displayed site. Choose **Insert into note** once. The extension inserts the reviewed Markdown with paragraph spacing. Only the text reaches the page. The site may autosave or process changes. A site that cannot resolve relative files may require you to attach the images yourself.

Selected text, changed targets, protected pages, read-only controls, frames and rich-text editors do not support direct insertion. Keep the original tab selected in its window. The target expires after 15 minutes. Copy manually or reopen from the note if needed. To remove the extension, use the browser's extensions page. Removing it does not delete saved files.

## Limits and privacy

- Up to 12 static PNG or JPEG images, 8 MiB each, 32 MiB total, 16 million pixels each, at most 8192 pixels on either side. PNG copies are redrawn by the browser and limited to 64 MiB combined. Metadata, color profiles and original compression may change. Originals are untouched.
- Titles use letters, numbers, underscores and hyphens. Other punctuation becomes a hyphen. The initial date is local. Sequence numbers run from 1 to 9999. Supply a short relative subfolder using forward slashes. URLs, absolute paths, dot segments and reserved device names are rejected. Spaces are encoded in Markdown.
- Images and edits stay in memory. Export before closing or reloading. Only an explicit English or Simplified Chinese preference is kept locally when available. First run and invalid preferences use English. Browser dialogs follow system settings. Switching languages leaves your data and links unchanged.
- The extension requests only `activeTab` for temporary access following a toolbar click and `scripting` for the targeted caret check and insertion. No background clipboard reading, site-wide access, remote fetching, automatic uploads, submission, tracking or runtime dependencies. Copy uses the browser clipboard on request with a manual fallback.

## Source

Extract **LXCaptionIngot-Source.zip**. In its top folder, Node.js 20 or later can rebuild the single HTML with `node build.cjs` and run `node --test tests/core.cjs` using built-in modules. The extension uses the files in `extension/` directly. See [desktop browser checks](docs/testing.md) and [rights](RIGHTS.md).
