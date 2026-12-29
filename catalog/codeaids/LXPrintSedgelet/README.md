# LXPrintSedgelet

Print selected lines from one or more source files with their original line numbers, visible file boundaries and predictable page breaks. Open **LXPrintSedgelet.html** in a desktop browser. Everything needed for the workspace is in that file.

[简体中文](README.zh-CN.md) · [MCP adapter](adapter/README.md) · [Test notes](docs/testing.md)

![Two source files in the print preview](docs/preview.png)

## Print your first excerpt

1. Double-click **LXPrintSedgelet.html**. If it opens as text, use **Open with** and choose a current desktop Chrome or Edge. No installation, account, editor plugin or internet connection is required.
2. Select **Open files** to choose one or more UTF-8 files, or **Paste code**, enter a file name and set the first original line number. The first import replaces the two examples. Subsequent imports append. Edits affect only the in-memory copy. Use the file controls to reorder, edit or remove a file. Undo is available immediately after removal.
3. Select a file and enter **Line ranges** such as `4-12, 16, 21-29`. Use increasing, inclusive original numbers with no overlap. Leave blank for every line. If pasted text starts at 40, select `40-42` for its first three lines. Changing the text or first number resets that file’s selection.
4. Choose A4 or Letter, the font size (9–14 pt, initially 13), a header, numbering, wrapping and whether each file starts a new page. Click the zoom percentage to fit the sheets again. Use **Alt+/** to find a control, **Enter** to focus it or **Esc** to return.
5. Select **Print**. Choose matching paper, portrait, 100% scale, no margins and no browser headers or footers. Check the print preview before printing or selecting a PDF destination. Zoom and the one/two-page view affect the screen only.

## Take the result with you

- **Save HTML** writes a separate, script-free document containing the selected code, ready to open and print. Keep the original app to prepare new documents.
- **Save JSON** includes file metadata, selected source fragments, layout choices, pages and the page index. Page numbers start at one. File IDs and fragment positions start at zero. Join `raw` fragments for each file and line to reconstruct that selected line. `display` expands tabs at four-column stops. Line terminators are not part of the fragments.
- For automation, unzip **LXPrintSedgelet-Adapter.zip** and keep its files together. Use Node.js 22+ with a local MCP stdio client. Set the command to `node`, the single argument to the absolute path of the extracted `main.cjs`, and call `lxprintsedgelet_paginate`. See the [configuration and worked example](adapter/README.md). Send the source text directly. The default adapter size is 12 pt. Set the same options on both surfaces for matching pagination.
- **LXPrintSedgelet-Source.zip** contains the sources, generated app, tests and documentation. Compare downloads with **SHA256SUMS.txt**. This initial version (0.1.0) requires no data migration. Keep a previous copy when replacing the app.

## Limits and recovery

Up to 20 files, 200,000 UTF-16 code units of source in total and 200 pages. Use nonempty UTF-8 text without NUL. CRLF, CR and LF are supported. A final newline contributes an empty line. Invalid batches leave the existing files in place. A range error identifies the file by its list number. Clear or correct that range. If wrapping is off, a line that will not fit blocks export until you enable wrapping or use a smaller font.

The formatter estimates widths from grapheme clusters. Color cues use simple patterns and can misidentify syntax. Long names and headers may be shortened visually. Unusual scripts, fallback fonts, printer margins and scaling can change the result. Check the final preview. This app does not connect to an editor, execute source code or control a printer directly.

## Privacy, language and verification

The app reads files only through your selection. It does not upload content, request clipboard access or save project data. Closing or reloading clears your work. Only an explicit language choice (English or 简体中文) is stored locally when available. First use and invalid settings default to English. With blocked storage, changes last for the session. Downloads contain readable source and file labels. Review them before sharing. The local adapter has no network or arbitrary path access. Its host client may handle content separately.

Rebuild with `node build.cjs` and run `node --test tests/core.cjs tests/adapter.cjs` in a working copy. [Browser test instructions and coverage](docs/testing.md) include Windows results and remaining gaps.

[MIT license](LICENSE) · [Rights and compatibility](RIGHTS.md)
