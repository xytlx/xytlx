# LXColumnIlex

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Copy one field from many aligned log lines at once. Drag a rectangle over a read-only grid, check the result beside it, and copy it or save a UTF-8 text file.

[简体中文](README.zh-CN.md) · [Test notes](docs/testing.md) · [MIT](LICENSE)

![Column selection in a synthetic station log](docs/preview.png)

## Choose an entry point

- **For text you have** — double-click `LXColumnIlex.html` in a current desktop Chrome or Edge browser. The sample log is synthetic and already has a selection. Drag a new rectangle and choose **Copy selection**. Use **Paste text** or **Open file** for your own log. **Original text** lets you inspect or edit a working copy. The app never overwrites your file.
- **For text on a web page** — unzip `LXColumnIlex-Extension.zip` to a folder you will keep. Open `chrome://extensions` or `edge://extensions`, enable Developer mode, choose **Load unpacked**, then select the folder containing `manifest.json`. No store or account is needed. The offline app has an illustrated installation guide.
- **For development** — extract `LXColumnIlex-Source.zip`. The included HTML and extension are ready to run. Node.js is needed only to rebuild or test.

## Work on a web page

1. On a regular HTTP or HTTPS page, click LXColumnIlex in the extensions menu and click a visible text block. Alternatively, highlight the desired text first and then click the extension.
2. Drag in the temporary grid. Set **Tab width** if your fields do not line up. Coordinates are inclusive and start at 1. You can enter the row and column limits directly.
3. Check **Preview**. Copy the selection or choose **Save .txt** for `columns.txt`. Press Esc or **Close** to remove the tool. To uninstall, remove it from the browser extensions page.

When the grid has focus, arrows move to one cell. Shift + arrows extends from the anchor. Home / End goes to the first / last column. Add Ctrl or ⌘ for the first / last cell. Ctrl or ⌘ with A selects the grid and with C copies the selection. If clipboard access fails, use the highlighted preview and the system copy shortcut.

## How columns work

- Tabs advance to the next 2, 4 or 8 cell stop. Short lines receive spaces. CRLF, CR and LF are recognized. A final newline contributes an empty row. TXT uses UTF-8 and LF, with trailing spaces preserved. Clipboard consumers may change line endings.
- `Intl.Segmenter` groups graphemes. Common full-width CJK text and emoji occupy two cells. Most other graphemes occupy one. At a boundary the entire grapheme is included once, even when a row becomes wider than the box. Expect differences from some fonts, terminals, bidirectional layouts and complex scripts. Check the preview.
- Limits are 1 MiB per local UTF-8 input, 10,000 rows, 4,096 cells per row and 2 million cells each for the expanded content and the rectangle. The page reader stops at 25,000 visited nodes or 1,048,576 UTF-16 units. Narrow the source or rectangle if needed. NUL and invalid UTF-8 files are rejected.
- Use ordinary static text, preferably preformatted. Line wrapping and CSS layout are not reproduced. The reader skips form fields, editable areas and common hidden elements. CSS tricks, partially visible or virtualized content can affect extraction. It does not traverse frames or shadow trees, parse HTML tables, collect code blocks or search files. A **!** badge indicates that the tool could not open. Hover for guidance or use the offline version. Browser settings and protected sites can block extensions.

## Privacy and permissions

No network requests, telemetry, remote code, background page scanning or clipboard reading. Local operation needs no runtime installation. The extension's **activeTab** grants temporary access on invocation, **scripting** inserts the packaged workbench in the top frame, and **storage** keeps only an explicit language preference in browser-local extension storage. No persistent site permissions or assigned shortcuts are requested. The host page still controls its own content and may observe user interaction. Use the offline file for sensitive work.

The HTML and extension keep independent settings. Each starts in English unless an explicit valid choice exists. Only English and Simplified Chinese are available. Switching retains text and selection. A blocked storage API allows in-session changes. Switching never translates data. Review the selection before sharing. Saved downloads and clipboard content remain after closing.

## Build and verification

Use Node.js 20+ with full ICU. From the source root, run `node build.cjs` to regenerate the HTML and `extension/panel.js` with built-in modules. Run `node --test tests/core.cjs` without extra dependencies. Browser checks require Playwright and installed browsers, as described in [test notes](docs/testing.md). Windows desktop browsers were exercised. macOS has not been tested.
