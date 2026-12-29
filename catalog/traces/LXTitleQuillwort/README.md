# LXTitleQuillwort 0.1.0

Find an exported assistant session by the name you remember. Keep aliases and color labels tied to stable session IDs, preview batch naming rules and carry manual titles into later imports.

[简体中文](README.zh-CN.md) · [MCP adapter](adapter/README.md) · [Tests](docs/testing.md) · [MIT](LICENSE)

![Session index with original sample data](docs/preview.png)

## Start offline

1. Double-click **LXTitleQuillwort.html** in a current desktop Chrome or Edge browser. No server, account or installation is needed. The sample is editable. Use **简体中文** to switch languages.
2. Select **Import sessions**, choose your own UTF-8 JSON or JSONL files, or paste the list below. Check **Preview import** and **Confirm import**. Your first import replaces the sample. Subsequent imports merge by exact, case-sensitive ID.
3. Click a row, type a name and comma-separated aliases, choose a color, then **Save changes**. Try searching for an alias. **Export index** downloads the entire index, including rows outside the current filter. Verify the download and import that JSON first on your next visit.

```json
[
  {"id":"station-01","title":"Draft","project":"North"},
  {"id":"station-02","title":"Draft","project":"South"}
]
```

Try selecting both rows and entering **Batch rename**. Use `{project} / {title} · {n}` and inspect the comparison. The first name becomes `North / Draft · 01` if neither row is manual. **Undo** reverses one import, edit or batch change. Use **Alt+/** to search actions. Enter focuses the control, Escape returns.

## How naming works

- The editor saves a manual name. **Use original** restores the most recently imported source title and allows rule changes again. Finish or discard an edit before changing rows or exporting.
- Checkboxes remain selected across filters and pages. The header checkbox selects every filtered result. With nothing checked, a batch uses all filtered rows. The optional text condition searches the original title and project. Rules run once, skip manual rows and support `{title}`, `{project}`, `{id}` and `{n}` (eligible order, starting at 01). A missing project contributes an empty string. A preview shows up to 50 changes and counts the full result.
- A refresh replaces supplied source titles and projects in input order. It keeps existing manual and rule names. Explicit manual names take priority over rule names. Aliases merge by exact value. An incoming color can fill the default ink label.
- **Conflicts** flags matching names or aliases across IDs after Unicode NFKC normalization, trimming and lowercasing. Edit one to disambiguate. If two manual names refer to one ID, choose a candidate or type a name and save. Rejected names are remembered in the exported record to avoid reopening that decision.
- Import an earlier export to continue on another machine. To restore a backup without merging, open a fresh tab and import the backup first. Keep separate copies of important indexes.

## Inputs and limits

Use a flat object, an array, a `sessions` array in an object, one object per line or a saved `LXTitleQuillwort/1` snapshot. A simple record needs a string `id`. Optional fields include `title`, `project`, `name` (manual), `aliases` (string array) and `color` (ink, blue, violet, cyan, green). A missing title falls back to the ID. Distinct exports must share an ID namespace or use unique prefixes.

Selected events can use `sessionId`, `session_id`, `conversationId` or `conversation_id`. These override event IDs and must agree. A file with `type: "session_meta"` is treated as a metadata log, using only those entries and their `payload.id` and optional `payload.title`. Keep formats in separate files. Convert unsupported schemas to a list first. Do not supply message IDs as session IDs. A malformed import leaves the index unchanged. Clear the input and retry.

At most 100 files and 8 MiB combined per import, 5,000 session records per update or index, 1.5 MiB compact snapshot. Each list of aliases, pending or rejected names holds up to 32 values. Limits in UTF-16 units are 160 for IDs, 120 for projects and 200 for names, templates and individual aliases. Use single-line text. A long generated title must be shortened before applying.

## Privacy and permissions

The page reads only selected files or pasted text. It makes no network requests, writes no client databases and does not rename live sessions. Only an explicit language preference is stored locally. English is the fallback if preferences are absent, invalid or unavailable. **Changes live in the tab until exported.** Downloads contain plain-text session metadata, including original titles, aliases and naming decisions. Protect them like your source data. Use files you have permission to process.

## Optional MCP service and development

Extract **LXTitleQuillwort-Adapter.zip** and configure your stdio host to run Node.js 22+ with the absolute path to `main.cjs`. No install step is required. The service accepts snapshot objects, updates and queries. It keeps state only for the running process. See the [adapter guide](adapter/README.md) for setup and sample calls.

To rebuild from the source archive, run `node build.cjs` and then `node --test tests/core.cjs tests/adapter.cjs`. Browser automation separately needs Playwright and installed desktop browsers. See [testing notes](docs/testing.md) and [rights](RIGHTS.md).
