# LXTemplateTeasel

Find which filters, tests and calls a Jinja-style chat template expects before moving it to another runtime. Compare two capability lists side by side, jump to each use and take a reusable list of requirements away. The checker runs offline and never evaluates a template.

[简体中文](README.zh-CN.md) · [MCP setup](adapter/README.md) · [Test evidence](docs/testing.md)

![Two example runtime lists compared with one template](docs/preview.png)

## Open the desktop page

1. Save **LXTemplateTeasel.html** and double-click it in a current desktop browser. There is no installer or server. The initial template and both profiles are fictional examples.
2. Press **Open template** for UTF-8 text, or paste into **Chat template**. Use the file option for long templates. Replace the example lists by typing JSON or using the file icon in each runtime header. Turn **Compare B** off for one list.
3. Choose **Run check** or press Ctrl/⌘ + Enter. **Missing** finds gaps in either profile. **Unknown** finds references with insufficient information. **Differences** shows rows where the states disagree. Select a line number to highlight the source.
4. **Export requirements** downloads `requirements.json` for reuse as a profile. **Save report** downloads `template-report.json` with both results and locations. Exports always cover all rows. Edits invalidate the last result until you run the check again.

Use Alt+/ to find an action. Enter focuses the first match and Esc returns. The question mark opens the guide. English is the default. Switching to 简体中文 preserves input. Only an explicit language choice is saved in local browser storage when available. The page does not save your work between sessions. Keep the original files.

## What the lists mean

```json
{"filters":["trim","safe"],"tests":["sequence"],"macros":[]}
```

Each provided array is a complete, case-sensitive set of supported names in that category. An empty array declares no support. Omit a category for unknown support, or use `{}` when collecting requirements without a known runtime. Include external functions and dotted call targets in `macros`. A local macro definition and calls matching its name anywhere in the file are marked **Local**. No built-in names are presumed available.

Coverage is supported external occurrences divided by all detected external occurrences, including repeats and unknowns. Local rows are excluded. A dash means no external occurrences. The minimum export is the sorted, deduplicated set of static external names across all branches. Dynamic targets have a `?` marker in the report and cannot enter that set. Review warnings before using it.

## Scope and privacy

- Standard `{{ ... }}`, `{% ... %}` and `{# ... #}` delimiters, filter blocks, `is not`, dotted names, nested calls, quoted strings, comments, whitespace markers and raw blocks are recognized. Literal selectors in `map`, `select`, `reject` and their applicable attribute variants can name further dependencies.
- This is a lexical check. It cannot verify arguments, syntax in general, scope, imports, object types, runtime versions, aliases or branch reachability. A method can appear as a required call. Duplicate macro names use the last definition line. Dynamic or custom syntax can yield incomplete or extra findings. A clean report cannot certify that rendering will succeed.
- Up to 100,000 UTF-16 units per template, 2,000 references, 100 diagnostics, 512 unique names per category and 128 UTF-16 units per name. Use identifiers or dotted identifiers. Files are limited to 1 MiB each and profile editors to 512,000 units for analysis. Text areas normalize line endings to LF. Line and column start at 1. Offsets start at 0 and count UTF-16 units in the analyzed string.
- Only chosen files and text you enter are read. The page needs no account, network access or extension permissions. It handles text pasted into its fields. Reports include names but omit template text and profile contents. Inspect exports before sharing. A separate MCP host may keep or transmit requests under its own policies.

## MCP and source

For an agent, unzip **LXTemplateTeasel-Adapter.zip**, keep the files together, and follow the [stdio instructions](adapter/README.md) with Node.js 22 or later. The page and adapter are independent. There is no runtime package install.

For development, extract **LXTemplateTeasel-Source.zip**, enter its single project folder and run `node build.cjs` and `node --test tests/core.cjs tests/adapter.cjs`. Browser testing also needs Playwright and an installed desktop browser. See [testing](docs/testing.md). Replace a previous standalone copy only after keeping a backup. Delete the copy or remove the client's launch entry to uninstall.

Version 0.1.0 · [MIT](LICENSE) · [Rights](RIGHTS.md)
