# LXNotebookBeryl 0.1.1

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Turn a format 4 notebook into a readable Python script and rebuild it after edits. Review matching cells side by side and see exactly how many outputs, attachments and metadata fields survive. [简体中文](README.zh-CN.md)

**Double-click `LXNotebookBeryl.html`** in a current desktop browser. No installation, Python, server or network is needed. The tide example opens immediately.

![Notebook and script with a shared selection](docs/preview.png)

## Save a script and rebuild

1. Select **Open file** and choose a UTF-8 `.ipynb` or `.py`. The extension determines the direction. Inspect a pair with **View full cell**, or press ↑ / ↓ on a pair. The center arrows feed the result back into the tool, using an in-memory map when returning from a notebook.
2. Choose **Download .py** to save a script. For a return trip, also choose **Save companion map**. Keep that JSON file private. It contains a snapshot of the entire notebook, including original code, metadata, attachments and outputs.
3. Edit the script elsewhere. Keep each `id` with its cell. Open the edited script and select **Load companion map**. Compare the original and retained counts. Choose **Download .ipynb**. Without the map only cell types, text and IDs travel in the script.
4. For a quick check, change `1.4` to `1.6` in the example script. Loading its map should retain one attachment and drop both outputs. The original files remain untouched. Use the browser's download history to locate new files.

## What is retained

- Use `# %%` at the start of a line for code. Use `# %% [markdown]` and `# %% [raw]` for commented text. Both `#%%` and `# %%` work. Nonblank content before the first marker becomes a code cell. Empty cells are supported.
- Export adds an `id="…"` to each marker. Missing IDs are generated. Imported IDs must be unique and contain 1–64 ASCII letters, digits, hyphens or underscores. Notebook output uses format 4, minor version at least 5.
- A matching ID, type and text after newline normalization restore the saved cell, including its original source chunks and attachments. Changed cells keep their ID but lose old metadata and attachments. The map also restores notebook metadata. A map with no matching ID is rejected unless both files contain zero cells. Matching IDs are not proof of origin. Use only your own trusted map.
- Only the unchanged prefix of ordered code cells retains execution counts and outputs. Editing, adding, removing or moving code clears results from the first difference. Markdown edits alone leave code results intact. Cached results can still be outdated if external data, execution order or the environment changed. Use **Clear all outputs** to discard all execution counts and results. Metadata can still contain sensitive values.
- Metadata counts include top-level keys in notebook and cell metadata. The preview shows up to six lines of source and the first output. A numeric list in plain text can produce a small line chart. Open the full cell for the complete script fragment and notebook JSON. Navigate groups of 60 cells using the edge buttons or Home / End on a pair.

## Boundaries and privacy

UTF-8 only. Maximum 16 MiB per file, 5,000 cells and 200,000 physical script lines. Export uses LF and one final structural newline for a nonempty script. Use a second newline for a trailing newline in the final cell. Keep the original for exact file formatting. JSON numbers use JavaScript precision.

The scanner recognizes ordinary quoted strings, continuations and triple-quoted strings. It is a lexical subset for Python, with no full parser for nested formatted expressions, magic commands or other languages. Check scripts before using them. Magic commands are kept as text and can be invalid Python. Unclosed strings can block conversion. Literal delimiter comments in exported cells use a reserved `#|lx|` prefix. Marker titles, extra options and editor-specific metadata directives are not interpreted as notebook metadata. No automatic sync or live editor integration.

This is a structural reader. It checks common cell, output, MIME and Base64 shapes, without decoding media, validating the entire schema or checking Python syntax. It never runs input, renders active HTML, follows attachment links or uploads data. Only selected files are read. Downloads are initiated by you. A failed load leaves the previous preview in place with a warning. Clear the workspace with ×. Browser storage is used only for an explicit English or Simplified Chinese choice. English is the fallback. The switch also works for the current session if storage is blocked.

## Command line and development

Extract `LXNotebookBeryl-Adapter.zip` and run `node main.cjs --help` with Node.js 20+. See [CLI instructions](adapter/README.md). To rebuild from `LXNotebookBeryl-Source.zip`, enter the extracted folder and run the following with Node.js 20+.

```sh
node build.cjs
node --test tests/core.cjs
node --test tests/adapter.cjs
```

[Desktop browser checks and tested environments](docs/testing.md) · [Independent compatibility and rights](RIGHTS.md) · [MIT](LICENSE)
