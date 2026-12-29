# LXTableCatkin

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


[简体中文](README.zh-CN.md) · 0.1.1 · [MIT](LICENSE)

Copy just the rows and columns you need from a web table. Keep grouped headings or omit them, preview the exact tab-separated text and paste it into a spreadsheet. You can also save the selection as a UTF-8 CSV file.

![The offline tool with four columns selected in fictional greenhouse orders](docs/preview.png)

## Start

- **Offline** — double-click `LXTableCatkin.html` in a current desktop Chrome or Edge browser. Try the selected sample or choose **Import table**. Paste TSV, CSV or static HTML, or choose a local UTF-8 file. Select the format manually if detection gets it wrong.
- **On a web page** — extract `LXTableCatkin-Extension.zip` to a permanent folder. In `chrome://extensions/` or `edge://extensions/`, enable **Developer mode**, choose **Load unpacked** and select the folder containing `manifest.json`. Open a web page containing an HTML table and click **LXTableCatkin** in the extensions menu. The snapshot opens in a new tab. You can pin the action for quicker access. The offline file also shows the steps under **Install extension**.

No account, server, paid service or runtime installation is required. The interface starts in English. Choose **简体中文** or **English** at the top. Each edition remembers the choice locally where storage is available. Changing language leaves data and selections intact.

## Choose and copy

1. Choose a source if several tables are present. Check **Header rows** first. Text imports assume a header when there is more than one row. For HTML, leading header rows are detected. Choose zero to treat every row as data. Changing the count resets the range.
2. Click one cell or drag across a rectangle. Use Shift and a second click, or Shift and the arrow keys, to extend it. Tick individual column boxes to skip or add columns within the selected rows. **Select all** restores the full range. Row numbers count data rows only.
3. Toggle **Include headers**. Multiple levels become one path such as `Press / Studio` per column. Merged data cells repeat by default. **Leave blank** keeps only the original top-left value, even when that corner lies outside your selection.
4. Check **Copy preview**. Choose **Copy TSV** and paste into your spreadsheet. If copying is denied, use Ctrl+C or ⌘C on the selected preview. **Download CSV** writes comma-separated data with a UTF-8 BOM, CRLF records, doubled quotes and quoted fields when needed.

**Protect text** adds an apostrophe before number strings with leading zeros and likely formulas, including signed numbers. The preview reflects this change. Some programs show the apostrophe. **Original** retains the extracted values, which can cause spreadsheet programs to strip zeros or evaluate formulas. Use original mode only for trusted data. Review the destination's import settings and choose text columns when needed. No text format can enforce how another app parses it.

## Permissions, privacy and limits

- Manifest V3 uses `activeTab` for temporary access on toolbar activation and `scripting` to read rendered table text once from the main frame. No standing site access, content scripts, clipboard reading, analytics or network requests. A normal user click writes to the clipboard or starts a local download.
- Each snapshot is independent. Return to the source page and click again for an update. Form controls, editable content and hidden elements are skipped. Nested tables are separate sources. Whitespace in HTML is normalized, with explicit line breaks retained. Static HTML is parsed in an inert template. External stylesheets and scripts do not run, so CSS-only visibility can differ from a rendered page.
- Requires actual HTML tables. Browser settings, restricted sites, frames, canvas and virtual grids are outside scope. Only loaded rows are available. Some virtualized tables cannot be identified. Compare row counts with the original. Complex or invalid overlapping spans may be rejected.
- Designed for small tables. Limits include 2 MB per file, 2 million text characters, 100 tables, 5,000 rows per table, 200 columns and 20,000 expanded cells per import. Reduce the input if it exceeds a limit. TSV paste handling of quoted tabs and multiline values varies by application. Try the CSV import route if necessary.
- Only the explicit language preference is stored by the tool. Closing the workspace loses the in-memory selection. Clipboard contents, browser history and files are managed by your system. Remove the unpacked extension on the extensions page to uninstall it.

## Source and tests

`LXTableCatkin-Source.zip` contains the source and tests. From the extracted project directory, use Node.js 20+ to run `node build.cjs` and `node --test tests/core.cjs`. The build inlines the shared application and license into the standalone HTML without dependencies. The `extension/` directory is directly loadable. Browser checks use a separate Playwright installation. See [test evidence and commands](docs/testing.md) and [rights](RIGHTS.md).
