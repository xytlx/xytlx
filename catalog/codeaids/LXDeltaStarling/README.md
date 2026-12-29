# LXDeltaStarling

Review two JavaScript or JSON snippets offline. See which tokens changed, which blocks moved and where only spacing differs. Select a finding to locate both excerpts, then export their exact ranges.

[简体中文](README.zh-CN.md) · [MCP setup](adapter/README.md) · [Test notes](docs/testing.md)

![Side-by-side review of the included example](docs/preview.png)

## Start with the HTML

1. Save **LXDeltaStarling.html** and double-click it in a modern desktop browser. The included example opens with real results. No server, account or installation is needed.
2. Select **New comparison**, paste the original on the left and the revision on the right. Choose **JavaScript subset** or **JSON**, then select **Compare** or press Ctrl/⌘ + Enter. Either side may be empty.
3. Select a change, or use the arrows and type filter. The bottom strip shows both excerpts and their starting lines and columns. The connectors follow the two panes as they scroll. Spaces, tabs and line breaks appear as ·, ⇥ and ↵ in whitespace previews.
4. **Edit inputs** keeps both snippets. **Export JSON** saves the full report even when the list is filtered. Check excerpts before sharing. Reloading discards your work.

Use **Alt + /** to search for an action, Enter to focus it and Esc to return. English is the default. Select 简体中文 to switch without resetting the comparison. Only an explicit language selection is remembered, where browser storage permits it.

## What the comparison means

- The JavaScript subset covers identifiers, simple numbers, operators, semicolon-separated statements, functions and balanced parentheses, braces and brackets. Quoted strings with escapes and line or block comments are indivisible. JSON mode checks nonempty input with the built-in JSON reader, then compares the original spelling and order.
- The engine groups tokens into siblings, compares unique blocks in relative order and aligns the remaining groups. A move is a plausible pairing of unique siblings with unchanged significant tokens. Formatting inside a move may produce another finding. Repeated, edited or cross-scope moves can appear as ordinary edits. Ambiguous cases may have multiple valid alignments.
- This is lexical review. JavaScript syntax and meaning are not validated. A line break can alter behavior. Template literals, non-comment slashes (including division and regular expressions), unclosed groups, invalid JSON or unrecognized characters trigger a warning and one text difference after trimming a common prefix and suffix. Other language extensions can be tokenized imprecisely.
- The hard limit is 32,000 UTF-16 code units per side. Above 5,000 tokens per side, 64 nesting levels, 1,500,000 alignment cells or 800 changes, review smaller sections to recover structural results.
- The report contains mode, warnings, token/group statistics when available and changes. Each before/after excerpt has text, start and end offsets measured in UTF-16 from zero, with the end excluded. Lines and columns count from one. Empty ranges indicate anchors. Browser text areas normalize line endings to LF. The adapter preserves the supplied strings. The differences are review notes, not a replayable patch.

## Offline use and local tools

The page needs no network or filesystem permission. It treats input as text and never runs it. No snippets are saved automatically. Exported reports may contain private code. The optional **LXDeltaStarling-Adapter.zip** requires Node.js 22+ and a local MCP client. Extract the ZIP and follow [the adapter guide](adapter/README.md). The service has no external dependencies. Check your client's own data handling before use.

## Build and test

Extract **LXDeltaStarling-Source.zip** and run these commands in its project folder with Node.js 22+.

```sh
node build.cjs
node --test tests/core.cjs tests/adapter.cjs
```

For browser testing, make Playwright and the desktop browsers available as described in [testing](docs/testing.md). This first release has no data migration. To remove it, disconnect the optional service and delete your local copies. Keep any exported reports you need.

[MIT](LICENSE) · [Rights and compatibility](RIGHTS.md)
