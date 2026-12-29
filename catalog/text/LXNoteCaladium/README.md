# LXNoteCaladium

Merge identical Markdown footnotes while keeping every citation connected to its note. Review conflicting labels, save a revised Markdown file and trace each change back to the source with a JSON map.

[简体中文](README.zh-CN.md) · [MCP setup](adapter/README.md) · [Testing](docs/testing.md) · [MIT](LICENSE)

![Two pairs of matching footnotes and one unused note in a coastal field journal](docs/preview.png)

## Start with the offline page

1. Save **LXNoteCaladium.html** and double-click it in a current desktop Chrome or Edge browser. No installation, account, network access or local server is needed.
2. The built-in example starts with both matches checked. Select **Preview changes**. Five citations now use two cited definitions. The unused wind note stays intact.
3. Use **Back to original** to change the selection. **Open Markdown** reads a UTF-8 file. For pasted text, select **New draft**, paste your source and choose **Review notes**.
4. In **Issues**, select a line number, then **Edit source** to fix the selected line. Check the notes again after edits. Changes to the source reset the group selection. Groups in your own draft start unchecked.
5. In **Matches**, check only groups you want to combine. Two identical notes can be intentional. Turn off **Renumber footnotes** to keep named labels. Preview again, then use **Save Markdown** and **Map (.json)** separately. Both are new downloads. Keep your original for comparison.

Press **Alt + /** to find an action by name. The arrow keys select a result, Enter moves focus without running it and Esc returns. First use is English. English and 简体中文 switch in place. Only an explicit language choice is stored locally. An invalid or unavailable setting falls back to English. Different file locations or browsers can have separate preferences. Save before closing or reloading the page.

## What changes

- Use `[^id]` and top-level `[^id]: text` definitions, with up to three leading spaces. Continue a definition with a tab or four spaces. Blank lines between indented paragraphs belong to the same note.
- Labels are case-sensitive, 1–128 Unicode characters without whitespace, brackets, backticks or backslashes. Exact matches ignore separator spaces and tabs after the colon and the type of line ending. Other whitespace and punctuation matter.
- Only cited, nonempty notes with an unambiguous body can be merged. The earliest definition stays at its location and gets the first cited label. If numbering is on, numbers start at 1 in order of first reference, skipping reserved labels. Missing, unused, empty and conflicting labels remain reserved. Correct those by editing the source.
- The map records `from`, `to`, source `referenceLines`, `definitionLines`, `removedLines`, membership in a merged group and protection status. Line numbers start at 1 and may repeat. The map can reveal original identifiers.
- Backtick code spans, common backtick and tilde fences, escapes and top-level indented code are skipped. The reading view is an aid to review. Check the exact Markdown in the editor and preview. Input HTML is never rendered.

## Limits and privacy

Review complex lists, nested block quotes, raw HTML, math, front matter, links, nested footnotes and dialect-specific syntax by hand. This is a targeted scanner. It does not implement a full Markdown grammar or control how other formats render repeated references. Very large drafts use a plain reading view. Maximum input is 1,000,000 UTF-16 units, 50,000 lines and 20,000 recognized markers. UTF-8 files retain their BOM and line endings through direct review. Editing text can normalize mixed line endings.

The page reads only what you paste or choose. It has no remote assets, telemetry or upload function. Downloads use your browser's normal settings. The optional MCP adapter has a separate host and privacy boundary.

## Use with an MCP client

Extract **LXNoteCaladium-Adapter.zip**. Keep the files together. With Node.js 22 or later on your PATH, register a local stdio server in your MCP client. Use `node` as the command and the absolute path to the extracted `main.cjs` as its only argument. Restart the client, check for `lxcaladium_analyze` and `lxcaladium_apply`, then follow the [worked example and configuration](adapter/README.md). No npm installation is required for either product. The adapter returns the new text and map to the client. The client controls saving and any transmission to other services.

## From source

Extract **LXNoteCaladium-Source.zip** and open its versioned folder. Run `node build.cjs` to rebuild the single HTML file and `node --test tests/core.cjs tests/adapter.cjs` to exercise the engine and real stdio service. Browser checks require Playwright separately. See [tested versions, commands and manual checks](docs/testing.md).
