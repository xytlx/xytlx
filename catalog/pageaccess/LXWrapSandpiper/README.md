# LXWrapSandpiper

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Read long code and log lines where you found them. Wrap only the blocks that need it, keep the site's highlighting and copy controls, and restore the layout when finished.

[简体中文](README.zh-CN.md) · Version 0.1.1 · [MIT](LICENSE)

## Try it offline

Double-click **LXWrapSandpiper.html** in a current desktop Chrome or Edge browser. The example is synthetic. Choose **By word** to see a long identifier spill past the ruler, then **Break long strings** to fit it. Clear the example and paste your own text, or select **Open file**. Adjust text width, tab width and line height. The editor stays unwrapped while the preview updates.

Both overflow readings use the selected text width. Each measures the widest line's excess in CSS pixels. The editor itself can be wider than the ruler. The numbers in the right gutter refer to source lines. The return marks identify lines with soft breaks.

**Export layout** downloads `LXWrapSandpiper-layout.json` with version, mode, width in pixels, tab size and line height. It contains settings only. Apply the equivalent settings manually in the extension. The page sets its own width.

![Offline comparison using the included survey example](docs/preview.png)

## Wrap an actual web page

1. Extract **LXWrapSandpiper-Extension.zip** into a folder you will keep. If using the source archive, use its `extension` folder.
2. Enter `chrome://extensions` or `edge://extensions` in the address bar. Enable **Developer mode**, choose **Load unpacked**, and select the folder that directly contains `manifest.json`. The offline file includes an illustrated setup guide.
3. Open an ordinary HTTP or HTTPS page. Click **LXWrapSandpiper** in the toolbar's Extensions menu. No layout change occurs until you choose a wrapping mode.
4. Use the top row to wrap all listed blocks, or choose a mode under any block. Click a block number to scroll to it. The arrow shows the original and current excess width. **By word** uses normal break opportunities. **Break long strings** can also split a long URL or identifier visually.
5. Leave tab width and line height on **Page** to preserve site settings. Changes apply to wrapped blocks. **Rescan** or reopen the popup for newly added code.
6. Choose **Original** for one block or **Restore all** for the entire page. The compact upper-left bar shows the combined excess across adjusted blocks. Its arrow pauses or resumes wrapping. The cross hides the bar. Reload the page to clear the session.

![An unpacked extension working on the local test document](docs/in-place.png)

## Scope and privacy

- The extension uses [activeTab](https://developer.chrome.com/docs/extensions/develop/concepts/activeTab) for the tab you activate and [scripting](https://developer.chrome.com/docs/extensions/reference/api/scripting) to run its packaged function in the main document. It requests no standing host access, tabs permission, clipboard access or background worker. It adds a scoped stylesheet, temporary block markers and a small control bar. The site can observe changes to its own document.
- The popup receives measurements and block state. No code text, browsing history or source files are collected or uploaded. There are no analytics or runtime downloads. The two interfaces use separate local language preferences. English is the default. Click **简体中文** or **English** to switch. If browser storage is unavailable the current view still works.
- Only rendered, horizontally overflowing preformatted blocks and common code or log containers are targeted. Inline snippets, form fields and typical editors are skipped. Browser pages, protected pages, frames, closed shadow trees, virtualized editors and canvas content are outside scope. Custom styles, fixed gutters and complex tables can leave overflow or misalign line numbers. Site scripts remain responsible for their own clipboard formatting. A page reload discards changes. Refresh affected pages after disabling or removing the extension.
- The offline file is independent and cannot modify other tabs. Local files must be UTF-8 text up to 256 KiB. The editor accepts up to 100,000 UTF-16 code units and 3,000 lines. The browser normalizes line endings in the editor. Your file is never overwritten. Keep the original before closing the window.

## Development and verification

The runtime requires only the browser. Use Node.js 20 or newer to rebuild from source with `node build.cjs`. This combines the local HTML, CSS, shared rules and offline logic into the root HTML. Run `node --test tests/core.cjs` without additional dependencies. See [browser tests](docs/testing.md) for separate Playwright checks, versions and limitations. [Rights and compatibility](RIGHTS.md).
