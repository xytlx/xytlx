# LXRefBrambling

Move a figure, table or heading in a Markdown manuscript and update its number everywhere it is cited. Find broken references by line and export a linked reading copy with a machine-readable index. The editor runs offline in one file.

[简体中文](README.zh-CN.md) · [MCP setup](adapter/README.md) · [Test notes](docs/testing.md)

![Offline editor and reference index](docs/preview.png)

## First run

1. Double-click **LXRefBrambling.html** in a recent desktop Chrome or Edge. No server, account or installation is needed. The first document is an editable example. Select **Output** to see its numbered Markdown.
2. Choose **Open Markdown** for a UTF-8 file or **New** to paste text. Place the caret on a heading, a figure line or a separate table caption. Choose **Add anchor**, pick a type if prompted, enter a short key and confirm.
3. Put the caret in a sentence, choose **Cite**, select the target and insert it. Cut and move the marked block in **Source** to update the numbers. Clicking an index row selects its definition. The return arrow shows its uses. Click any problem in **Issues** to select the offending marker.
4. Inspect **Output** and choose English or simplified Chinese for the generated labels. Under **Export**, keep **Source Markdown** for future edits. Download **Numbered Markdown** for readers and **JSON index** for inspection. Files go to browser downloads. Export before closing or reloading.

Use **Alt+/** to search actions, Enter to focus one, Esc to return. The guide and theme controls are in the header. Select **简体中文** or **English** to change the interface without translating the manuscript or its output labels.

For long manuscripts, prefer **Open Markdown**. Inserting thousands of lines through the editor can take longer in some browsers.

## A small manuscript

```markdown
## Route {#sec:route}

See [@fig:inlet] and [@tbl:depth] in [@sec:route].

![Inlet](inlet.png) {#fig:inlet}

Water depth {#tbl:depth}

| Site | Depth (m) |
| ---- | --------: |
| A    |       1.4 |
```

A definition ends its line. Put `sec` on a heading starting with one to six `#` characters and a space. Use `fig` or `tbl` on an image or a caption. Put a blank line between a table caption and the table. Only mark lines you want numbered. Keys are case-sensitive within each type. Use 1–64 Unicode letters or numbers, with combining marks, underscores and hyphens allowed after the first character.

Each type gets its own flat sequence in definition order. For example, `[@fig:inlet]` becomes `[Figure 1](#fig-inlet)` and the caption gets `<a id="fig-inlet"></a>` and a visible label. Moving the definition changes its number and preserves its target. Use a Markdown viewer that allows HTML anchors and keeps their IDs. Keep images alongside the manuscript using the original relative paths. The example uses illustrative filenames and does not include images.

Duplicate definitions, ambiguous targets, missing keys and invalid markers stay in the text. Fix the source and inspect the updated index. Each JSON entry has a one-based line and column plus a zero-based half-open UTF-16 range in the exported source. A file's byte order mark counts as one unit. Indexed titles are shortened to 240 units. Newlines from an imported file are reapplied by line position, with added lines using its first newline convention.

## Scope and privacy

- The scanner handles the explicit lowercase markers above. It skips backtick spans, common backtick and tilde fences, indented code, HTML comments and ordinary links, link definitions and destinations. An existing Markdown shortcut link takes priority over a marker of the same name. Escape a literal opening bracket with a backslash.
- It implements a focused Markdown subset. Complex nested lists, multiline HTML attributes, custom renderers, generated heading slugs, math, cross-file links and word processor fields are outside its scope. Editing the numbered copy cannot restore the original markers.
- The limit is 500,000 UTF-16 units and 5,000 recognized markers per manuscript. NUL is rejected. Large drafts and wrapped lines use plain editing without the line-number gutter. For very long texts, split at natural document boundaries and expect independent numbering.
- The page processes only text you paste or open. It does not fetch images, render submitted HTML or upload documents. It saves only your explicit language preference when local storage works. Copy requests clipboard write access on demand. If blocked, copy the selected text manually. Source text and URLs remain in exported documents. Inspect any untrusted content before opening it in another renderer.

## MCP and development

The separate **LXRefBrambling-Adapter.zip** needs Node.js 22 or newer. Extract it, select a local stdio server in your MCP client, use command `node` and pass the full path to `main.cjs` as one argument. Call `lxrefbrambling_compile` with `markdown` and optional `language`. See [setup and examples](adapter/README.md). The web editor works independently.

With Node.js 22+ in the source folder, run the following commands. The build and core tests use only built-in modules. Browser tests need Playwright available to Node and the two locally installed browsers.

```sh
node build.cjs
node --test tests/core.cjs
node --test tests/adapter.cjs
node tests/browser.cjs "LXRefBrambling.html" chrome
node tests/browser.cjs "LXRefBrambling.html" msedge
```

Version 0.1.0 · [MIT](LICENSE) · [Rights and compatibility](RIGHTS.md)
