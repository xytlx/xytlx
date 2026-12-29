# LXClipReedlet

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Save a selected passage or the main article as an editable Markdown note. Review the cleaned text alongside the draft, adjust the source and save locally. No account, server or installation is needed for the offline edition.

[简体中文](README.zh-CN.md) · Version 0.1.1 · [MIT](LICENSE)

![The offline workspace with a sample article and editable Markdown](docs/preview.png)

## Start with a file or pasted text

1. Double-click **LXClipReedlet.html** in a current desktop Chrome or Edge browser. The lighthouse article is an example. It is safe to replace.
2. Choose **Paste or open HTML**. Paste rich text, plain text or HTML, or open a UTF-8 `.html`, `.htm` or `.txt` file. Add the original page URL if you have it. Select **Convert to Markdown**.
3. Compare the article with **Markdown**, edit directly and switch to **Preview** to read. Choose **Save .md** or **Copy**. Check your browser's downloads before closing. If clipboard access fails, use Ctrl+C or ⌘C on the selected draft.

**Edit input** lets you revise a local import. **Trim extras** hides recognized related links, comments and bylines. Navigation and form controls are always discarded. **Note details** changes the generated title and source. Use those controls before hand-editing, as they rebuild the draft and ask before replacing manual edits. The downloaded UTF-8 text follows the Markdown editor exactly.

## Clip a live page

1. Extract **LXClipReedlet-Extension.zip** to a permanent folder. From source you can use `extension/` directly.
2. Open `chrome://extensions` or `edge://extensions`, enable **Developer mode**, choose **Load unpacked** and select the directory containing `manifest.json`. The offline edition has an illustrated guide under **Install extension**.
3. On an ordinary HTTP(S) page, select a passage or let the extension find the first eligible article or main region. Click **LXClipReedlet** in Extensions. Review the new tab and select **Save .md**.

For a missing or unusual article, select the passage and try again. For a restricted page, use only text you are allowed to paste. If local policy prevents loading unpacked extensions, use the offline edition. To remove the extension, use **Remove** in the browser's extensions manager. Save work first. Keep the previous unpacked copy to roll back.

## Privacy and scope

- The extension uses Manifest V3. `activeTab` gives temporary access after a click. `scripting` reads the top document once in an isolated world. `storage` passes a sanitized snapshot via extension session memory. The editor removes it on receipt. An interrupted handoff can remain until the browser session ends. No host list, resident script, default shortcut, broad tabs, clipboard-read or downloads permission.
- Conversion runs locally. No network requests for linked pages, remote images, fonts, analytics or synchronization. The original website can still use its own network connection. English is the default. Choose English or 简体中文 explicitly. Only that preference is stored locally per browser context and edition, where available. The language switch leaves the note unchanged.
- Save before leaving. There is no draft archive. Refreshing the editor does not replay a clip. Your browser controls downloads and clipboard history.
- Only clip material you can use. Hidden elements, forms, editable fields, scripts and common restricted regions are skipped. Filtering and credential masking are best effort. Complex CSS, visibility tricks, unusual markup and secrets embedded in visible text can escape detection. Inspect the result before sharing.
- Headings, paragraphs, emphasis, lists, quotations, simple tables, code, captions, alt text and HTTP(S) links are supported. The source is optional. Relative links require a base page URL. Query strings and fragments are removed, so some destinations change. Links are inert in the preview. Images are represented by text. Frames, shadow roots, attachments, PDFs, protected areas and dynamic content beyond the loaded document are outside scope.
- Local input is limited to 2,000,000 bytes. The reader also limits visited nodes, depth and text size. Try a smaller selection for very large pages. Offline parsing recognizes explicit hiding attributes, inline styles and simple hiding rules. It does not load stylesheets. The reading preview covers a subset of Markdown. Check complex tables, nested formatting and code in the editor.

## Source and verification

Use Node.js 20+ for development. No package installation is needed for building or core tests.

```sh
node build.cjs
node --test tests/core.cjs
```

Edit `workspace.html`, `coast.svg`, `icon.svg` and the shared code, CSS and `messages.json` in `extension/`. The build recreates `extension/editor.html`, `extension/locale.js` and the single-file edition with LF text. Pre-rendered extension icons are included. Keep those PNGs in sync if changing the icon. See [test evidence and browser commands](docs/testing.md) and [rights and compatibility](RIGHTS.md).
