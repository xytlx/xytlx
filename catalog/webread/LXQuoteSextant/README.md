# LXQuoteSextant

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Save a passage and your own margin note, then find it again on the same page. Preview how much of the passage a text fragment link reveals before you copy it.

[简体中文](README.zh-CN.md) · [Test evidence](docs/testing.md) · [MIT license](LICENSE)

![A selection and its matching margin note in the offline edition](docs/preview.png)

## Try it offline

Double-click **LXQuoteSextant.html** in a current desktop Chrome or Edge browser. No server, account or setup is needed. The initial sample address is fictional. Drag across the article or enter the first and last character numbers and choose **Apply**. Positions start at 1 and count Unicode code points, including newlines. **Change source** accepts a public HTTP(S) address and pasted plain text. It never visits that address.

Check the highlighted words and the link preview. Add a note, then choose **Save quote**. To change a note, choose **Notebook**, open an entry and use **Update note**. **Locate** checks the current text. **Clear mark** removes this tool's highlight and keeps the note. The original document is not archived. To revisit a pasted passage after reopening, supply the same address and text again.

## Use on a live page

1. Extract **LXQuoteSextant-Extension.zip** into a folder you will keep. If you have the source package, use its `extension` folder instead.
2. Open `chrome://extensions` or `edge://extensions`. Enable **Developer mode**, choose **Load unpacked**, and select the folder containing **manifest.json**. Pin LXQuoteSextant from the Extensions menu. The offline edition also has an illustrated **Extension guide**.
3. Select public article text, then click the toolbar icon. Write and save your note before dismissing the popup. Repeat for more passages on the same page.
4. To revisit a saved passage, manually open its page, click the icon, choose **Notebook**, select the entry and click **Locate**. The temporary highlight remains until cleared, replaced or the page unloads. Clearing it leaves normal browser selections and native fragment highlights alone.

The interface starts in English. Choose **简体中文** or **English** at any time. Only an explicit choice is remembered. Interface changes leave your source text and notes unchanged.

## Privacy and limits

- **Copy link** writes only on request. The link includes the page origin, path, quoted words and optionally nearby words. Anyone with the link can read them. Your note stays out of the link. Turn off **Include nearby words** to share less. When copying is blocked, use the selected link and Ctrl+C or ⌘C. Clipboard history is never read.
- The extension uses **activeTab** for temporary access after the toolbar click and **scripting** to check the selection, count matches or locate and clear on the active main frame. It scans eligible text locally for repeats only on selection or explicit lookup. It has no permanent site access, background worker, telemetry, remote scripts, automatic browsing or sync. Page scripts might notice a highlight. Use only public material you may quote. There is no paywall handling.
- The tool omits queries and old fragments. Different pages that depend on these may share one address. Check the path for sensitive data before sharing. Browser pages, files, frames, forms and editable regions are outside the capture scope. Hidden or excluded regions can break a passage. Shadow trees, custom viewers, PDFs, very large documents and dynamically changing pages can fail.
- Exact phrases work best at word boundaries. Whitespace is normalized. Multiline links use the first and last portions as range endpoints. The local matcher checks the full quote and can use saved context even when you omit it from the link. Ambiguous local results are refused. A browser may still choose another occurrence or ignore a fragment. Check the destination yourself.
- Saved items and language use browser local storage. The two editions have separate notebooks. **Export** writes all addresses, quotations, contexts and notes to unencrypted JSON. **Import** merges valid unique entries. It does not visit addresses or render imported HTML. Export before closing if storage is unavailable, moving the file, changing profiles, updating or removing the extension. Keep the previous files for rollback. Remove the unpacked extension via the browser's Extensions page.
- Up to 500 entries and 2 MB of JSON. Quotes and notes allow 1,200 and 2,000 UTF-16 units respectively. Pasted source allows 100,000 units. The page scan stops beyond 500,000 text units, 50,000 nodes, 180 levels or excessive matches.

## Build and test

Version 0.1.1 is the first local release. The runtime is native HTML, CSS and JavaScript. From the extracted source root, use Node.js 20+ to run `node build.cjs` to regenerate the standalone HTML and `node --test tests/core.cjs` to test the shared engine. Neither needs packages. [Browser tests](docs/testing.md) separately use Playwright and installed desktop browsers. Windows desktop was exercised. macOS has not been verified.
