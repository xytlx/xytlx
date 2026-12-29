# LXEmphasisLark

Turn a paragraph into a scalable SVG with highlights on specific words, repeated phrases or character ranges. Save the rules alongside the artwork as JSON so you can change the width, colors or wording later.

[简体中文](README.zh-CN.md) · [Local MCP server](adapter/README.md) · [Tests](docs/testing.md)

![Offline editor showing an annotated paragraph](docs/preview.png)

## Start with the offline editor

1. Double-click **LXEmphasisLark.html** in a current desktop Chrome or Edge browser. The single file works offline. If the system opens a text editor, use **Open with** and choose the browser.
2. Click **New** and paste your paragraph. Select some words, choose **Highlight selection**, pick a color and confirm. Alternatively, click **Add**, enter an exact phrase and leave **Occurrence** blank for all matches or enter a number such as 2. **Character range** uses positions starting at 1 and includes both ends.
3. Set the width, typeface, size, line height and background. Click a rule to edit it. **Export SVG** downloads the artwork. **Save JSON** downloads the editable project. Use **Open JSON** to resume. If you do not see a file, check your browser's Downloads list and permissions.

**Examples** has English, Chinese and mixed paragraphs. The interface starts in English. Click **简体中文** or **English** to switch without changing the paragraph. The editor remembers only an explicit language choice when local storage works. Use **Alt + /** to find a control, **Enter** to focus it or **Esc** to return. Use the undo and redo arrows to recover recent edits in this window.

## Output and limits

- Matching is literal, case-sensitive and includes overlapping occurrences. The last rule in the list wins at shared positions. A range stays at fixed character positions when text changes. Check any unmatched rules and edit their settings.
- Indices count grapheme clusters. A combined character such as a letter plus an accent counts once. A CRLF pair counts once. A tab displays as four spaces. The browser's text area uses LF line endings.
- Use left-to-right horizontal text. Width estimates and SVG `textLength` place text over the bands. Fonts are supplied by your system. Appearance, glyph availability and segmentation can vary by browser and viewer. Check the result in the destination app. There is no native rich-text integration with a diagram editor.
- The limit is 8,000 Unicode code points, 64 marks, 500 code points per phrase, 512 rendered lines and 512 KiB per JSON file in the editor. If there are too many lines, widen the block, reduce the type size or shorten the text.
- Zoom, rulers and the transparency checkerboard are preview aids. The SVG contains native text and backgrounds. JSON retains original rules, including marks hidden by overlaps. Both files can disclose your text. Save your work before closing or reloading. The browser determines download names and locations.

## Automation

Use Node.js 22+ with full Intl support for the optional **LXEmphasisLark-Adapter.zip**. Extract it, then register `node` with one argument, the absolute path to `main.cjs`, as a local stdio MCP server. Call `emphasislark_render`. [Setup, sample messages and schema](adapter/README.md) include how to save `structuredContent.svg` and `structuredContent.project`. The editor needs no Node installation.

## Privacy, build and license

The editor uses local files you choose, normal browser downloads and optional local language storage. It requires no extension, account, network request or remote font. The adapter reads stdin and sends JSON-RPC responses on stdout. It neither stores paragraphs nor sends them to any server. Your MCP client may have its own data policy.

From the source folder, run `node build.cjs` to regenerate the standalone file with built-in modules. Run `node --test tests/core.cjs tests/adapter.cjs` for the runtime checks. Browser tests use separate testing tools as described in [testing](docs/testing.md). To roll back, keep the earlier HTML and a separate JSON backup. This initial version makes no guarantees about future project formats.

Version 0.1.0 · [MIT](LICENSE) · [Rights](RIGHTS.md)
