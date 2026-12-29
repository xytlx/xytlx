# LXCallTrellor 0.1.1

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Highlight one interaction in a sequence diagram, style individual participants and export the result as SVG or PNG. Keep the source and styles together in an editable project, entirely offline.

[简体中文](README.zh-CN.md) · [Testing](docs/testing.md) · [License](LICENSE)

## Start

Double-click **LXCallTrellor.html** in a modern desktop browser. The single file includes the editor and a fictional checkout example. No server, package installation or sign-in is needed.

1. Select a participant or arrow on the diagram or in **Outline**. Try a different color, weight or arrowhead in **Inspector**. The curved arrows undo and redo changes.
2. Use **New** and the plus buttons to build a sequence. Use **Source** to paste text, reorder or delete lines, or **Open** to read a local UTF-8 file. Correct any reported line before exporting. An invalid draft keeps the last valid preview visible.
3. **Save project** downloads `sequence.lxct.json` with the source and styles. Reopen it with **Open**. **Export** produces a selection-free image. Images do not contain the editable project.

Use Tab and Enter or Space to select diagram items. Ctrl or Command with Z undoes changes, Shift+Z with the same modifier redoes them, and S saves the project. Use the zoom controls for large diagrams. English is the initial language. Select 简体中文 to change the interface without translating diagram data.

![Checkout example](docs/preview.png)

## Compatible input

```text
sequenceDiagram
  actor R as Reader
  participant D as Desk
  R->>D: Request title
  D->D: Find copy
  D-->>R: Available
```

Use one line per declaration or message. An undeclared ID creates a participant at first use. IDs start with a Unicode letter, number or underscore. Subsequent characters can also include marks and periods. Use `as` for display names. Lines starting with `%%` are ignored.

| Mark | Appearance |
| --- | --- |
| `->>` or `<<-` | Solid line and filled arrow |
| `->` or `<-` | Solid line and open arrow |
| `-->>` or `<<--` | Dashed return and filled arrow |
| `-->` or `<--` | Dashed return and open arrow |

This is an independent, limited sequenceDiagram implementation. Blocks such as loop and alt, notes, activation syntax and theme directives are outside its scope. Labels are plain text. Style overrides live in project JSON. After source changes, participants match by ID and calls by endpoints and label, in occurrence order. Check styling after reordering identical calls or editing multiple routes. A changed ID or route can lose its overrides.

## Limits and privacy

- Up to 32 participants and 160 messages, 64,000 UTF-16 units in source, 48 per ID, 120 per display name and 500 per message label. Input files up to 500,000 bytes. Text line endings normalize to LF.
- PNG uses up to 2× resolution with a cap of 8,192 pixels per side and 16 million pixels. Prefer SVG for large diagrams. System font availability affects glyphs and spacing.
- The browser must allow local JavaScript, SVG, canvas and downloads. Only selected files are read. No network, external assets or telemetry. Only the explicit language preference uses local storage, when available. Save before closing or reloading. Project files include the source and comments in plain text.
- Tested on Windows desktop Chrome and Edge. macOS has not been tested. For updates, keep a copy of the old HTML and project files. Open the old file to revert.

## Source

With Node.js 20+ run `node build.cjs` to rebuild the single HTML file using built-in modules and `node --test tests/core.cjs` for core tests. The optional [browser tests](docs/testing.md) use Playwright. No build is required to run the included HTML.

MIT © 2026 xytlx. See [RIGHTS.md](RIGHTS.md) for compatibility and asset notes.
