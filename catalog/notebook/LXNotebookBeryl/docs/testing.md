# Validation for 0.1.0

Tests used synthetic fixtures on Windows on 2026-12-26. The converter never ran notebook code. No real user notebooks or accounts were used.

| Environment | Evidence |
| --- | --- |
| Windows, Node.js 24.22.3 | 11 core tests and 2 process tests passed. No runtime packages. |
| Windows, Chrome 158.0.8127.108 | Offline desktop flow passed. The sample screenshot is from Chrome. |
| Windows, Microsoft Edge 159.0.4402.78 | Offline desktop flow passed. |
| macOS desktop browsers | Not tested. |
| Node.js 20 | Target minimum. This exact version was not tested. |

## Reproduce from the extracted source

```sh
node build.cjs
node --test tests/core.cjs
node --test tests/adapter.cjs
node tests/browser.cjs "/absolute/path/to/LXNotebookBeryl.html" chrome
node tests/browser.cjs "/absolute/path/to/LXNotebookBeryl.html" msedge
```

Supply the actual absolute path for the two browser commands. Browser tests need locally available Playwright (tested with 1.62.1) and the installed browser channels. Point `AXE_PATH` at a local copy of axe-core to include its checks. These external tools are used only for tests. `BERYL_ADAPTER` can point the process tests at an extracted CLI directory. They copy the two program files into an isolated temporary directory before invoking them.

Core tests cover Chinese, UTF-8 BOM, LF and CRLF, empty cells, preambles, literal comments, multiline and continued strings, Markdown, raw text, IDs, optional maps, output types, code edits, insertion, removal, reordering, invalid inputs, marker options and size boundaries. A separate local sweep checked 324 pairs of cells using combinations of line endings, delimiter comments, escapes and text. The process tests check actual output files, language preference, argument errors, invalid UTF-8 and refusal to overwrite.

Each browser opened a local document offline with a Chinese locale. Tests checked English first use, both switch directions, preserved selection, reopening, invalid and denied storage, sample, reset, file chooser, reverse conversion, downloads, edited output removal, invalid JSON, bad maps and attachments, recovery, empty files, inert markup, keyboard focus and a 65-cell document. No HTTP requests or page errors were observed. Desktop widths were 960, 1280 and 1440 CSS pixels. Zoom layouts at 125% and 200% used emulated viewport and device scale metrics. OS magnification and physical browser zoom controls were not tested.

Axe-core 4.10.3 reported zero violations on the English and Chinese sample and the edited English reconstruction in each browser. This limited automated check, keyboard checks and screenshot inspection do not establish full accessibility conformance. The tests check file structure and expected content. They do not run Jupyter, Python kernels, a complete schema validator or third-party editor extensions.
