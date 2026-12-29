# LXAsideMallow

Convert individual Markdown callouts between GitHub, Obsidian and MkDocs while checking titles, folding and type changes before export. The offline editor and local MCP service share a parser.

[简体中文](README.zh-CN.md) · [Local MCP setup](adapter/README.md) · [Test evidence](docs/testing.md)

![Example manuscript and live conversion](docs/preview.png)

## Start with a document

1. Double-click **LXAsideMallow.html** in a recent desktop browser. No installation, network connection, account or Node runtime is required for the page. It starts in English. Use **简体中文** at the top right to switch.
2. Try **GitHub** on the sample and open **Losses**. The custom headings move to the body and the expanded fold setting cannot travel with them.
3. Use **Open file** for a UTF-8 .md, .markdown or .txt file. Or replace the example by pasting into **Source**. Only the file you choose is read. A failed import keeps your draft.
4. Pick **Convert to**. Use the checkboxes under **Detected blocks** to include or exclude blocks. A line range selects the corresponding source. Editing the source resets selection.
5. Check **Markdown** for exact output. **Preview** illustrates the block structure and shows up to 300 starting lines. It does not render arbitrary HTML or emulate platform themes. **Losses** explains changes, skipped structures and fences.
6. Choose **Download .md** for a new Markdown file. **Copy** writes the converted text to the clipboard, with manual selection if clipboard access is denied. **Export report** downloads JSON with source ranges, headings, fold states, selections, fence spans and loss codes. Keep the original when reversibility matters.

Press Alt+/ to search actions. Use arrow keys and Enter to focus a control, then activate it with Space. Escape returns to the previous control. Use the browser's zoom controls as needed.

## Supported syntax and limits

- An untitled, unfolded uppercase NOTE, TIP, IMPORTANT, WARNING or CAUTION marker in a quotation is classified as GitHub. This syntax overlaps with Obsidian, so origin is inferred. Quoted headings with a custom title, a + or - fold marker, or other types are handled as Obsidian.
- MkDocs-style headers use !!!, ??? or ???+ with a type and optional double-quoted title. Each nonempty body line needs four spaces or one tab beyond the header indentation. Enable the corresponding admonition and details extensions in the rendering environment.
- Explicit quotation markers and consistent indentation are required. Unselected regions and same-format blocks remain intact. The converter changes structural prefixes while retaining body indentation and line endings. A GitHub title or a title containing double quotes on the way to MkDocs moves to the first body line. GitHub cannot preserve folds. An empty MkDocs title cannot suppress the destination heading. These changes and type mappings appear in the report.
- Examples of type mappings include danger → CAUTION and success → TIP for GitHub, and important → warning for MkDocs. Review the semantics of each approximation. Unknown types, unsupported header metadata, recognized nesting and indentation over 64 characters are protected. Backtick and tilde fences are skipped, including unclosed fences. A fence inside a converted block retains its payload with updated outer prefixes.
- This line-based converter does not implement full Markdown parsing. Lazy continuations, list containers, indented code without fences, HTML blocks, YAML, custom plugins and unusual mixed indentation can be ambiguous. Separate adjacent blocks with blank lines for the destination renderer. Verify the final rendered document. No PDF, HTML publication or Pandoc integration is included.
- The input limit is 256 KiB of UTF-8, 12,000 lines and 500 detected blocks. Use file import and download to keep original line endings and any UTF-8 BOM. Typing, pasting or clipboard operations may normalize line endings.
- Only an explicit English or Simplified Chinese preference is stored locally. If unavailable, changing language lasts for the session. The draft is held in memory. Download changes before reloading. Exported text and reports may contain private information and external references. Review them before sharing or rendering elsewhere.

## Local MCP and development

For MCP clients, extract **LXAsideMallow-Adapter.zip** and follow [the setup and request examples](adapter/README.md). Node.js 22+ runs `node main.cjs` in that directory. Use `asidemallow_inspect` and `asidemallow_convert` with actual Markdown strings. The service has no runtime packages or network calls. A host may retain requests.

For the source archive, use Node.js 22+ from the extracted root.

```sh
node build.cjs
node --test tests/core.cjs tests/adapter.cjs
```

Building regenerates the HTML. Browser tests use separately available Playwright and Chrome or Edge as described in [testing](docs/testing.md). The first release is 0.1.0. To remove it, disconnect the MCP server, close the page and remove the extracted files. Keep your original documents and any exports you need.

[MIT](LICENSE) · [Rights and compatibility](RIGHTS.md)
