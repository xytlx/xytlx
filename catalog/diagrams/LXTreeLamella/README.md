# LXTreeLamella

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Turn an outline or parent table into a spaced tree or forest. Follow one path, reorder whole branches and save a branch as an SVG for a document.

[简体中文](README.zh-CN.md) · Version 0.1.1 · [MIT](LICENSE)

Double-click **LXTreeLamella.html** in a current desktop browser with JavaScript enabled. No server, account, installation or connection is required. On first use the interface opens in English. Select **简体中文** for Simplified Chinese.

![An example garden catalogue with its path highlighted](docs/preview.png)

## Try it

1. Select **Woodland** in the sample. Click **Focus on branch**, choose **Top to bottom** and select **Silver birch**.
2. Click **Export → Vector drawing (SVG)**. This saves all visible nodes in the current branch, even those outside the viewport. Folded descendants and other branches are omitted. The drawing includes visible node IDs in tooltips.
3. Use **Show full tree** to expand the entire hierarchy. Choose **Export → Editable data (JSON)** to retain **all** nodes, IDs and sibling order. View settings and sample-specific icons are separate from the data. Import the JSON to continue editing.

## Bring your own data

Click **Import**. Paste data in the matching format or open a UTF-8 file. Confirm with **Apply data**. **Edit data** opens the full hierarchy as a parent table. Add, remove or rename rows and change parent IDs there. A validation error keeps the previous drawing and the draft. Correct the first reported line or JSON item, then apply again.

**Indented text (.txt)** uses one label per line. Start flush left. The first indent defines the number of spaces per level. Alternatively use one tab per level throughout. Blank lines are ignored. IDs are generated in order.

```text
Coast
  North
    Survey
  South
    Survey
Inland
```

**CSV or TSV (.csv, .tsv)** requires the three named columns. Use distinct, case-sensitive IDs without surrounding whitespace. Leave parent blank for roots. A parent may appear later. Row order within each sibling group matters. Quote a field containing commas and double any inner quotes.

```csv
id,parent,label
a,,Coast
b,a,North
c,b,Survey
d,a,South
e,d,Survey
f,,Inland
```

**JSON (.json)** uses an array such as `[{"id":"a","parent":"","label":"Coast"}]`. Use strings and an empty parent for a root. Only the three documented fields are retained.

## Controls and limits

- Select in the drawing or outline. Search matches names and IDs within the current scope, including folded nodes. Use Up/Down in the outline and Enter to select. Left/Right collapse and expand a branch. Use the arrows below the list to reorder siblings.
- Change the number of levels to reset individual folds. Choose one of four directions and three spacing presets. Drag empty canvas space or use scrollbars to pan. Use the corner controls to zoom or fit. Very large diagrams open near the selected node. Try search or a smaller branch.
- Undo and redo cover applied data and layout changes within the session. Up to 40 changes are kept. Save before closing or refreshing.
- Static, single-parent hierarchies only. Limits are 1,000 nodes, 100 levels and 160 Unicode code points per field. Each field occupies one line. Both input and normalized editable JSON must fit in 1 MiB. Large SVGs and font substitution may affect other viewers.
- Processing is local. The page reads only pasted text and explicitly chosen files. It does not monitor tabs, upload content or overwrite sources. The browser handles downloads. Only an explicit language choice uses browser storage. If unavailable, switching still works for the session.

## Build and test

The provided HTML is ready to use. From extracted source, Node.js 20+ can rebuild it with built-in modules.

```sh
node build.cjs
node --test tests/core.cjs
node tests/browser.cjs "/absolute/path/LXTreeLamella.html" msedge
node tests/browser.cjs "/absolute/path/LXTreeLamella.html" chrome
```

Browser tests require a separately available Playwright module and the corresponding desktop browser. See [test evidence](docs/testing.md) and [rights](RIGHTS.md). Keep a copy of the HTML and your exported JSON when changing versions.
