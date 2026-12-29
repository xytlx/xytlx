# LXPromptAcanthus 0.1.0

Write a system instruction once, fill its fields for one task or a whole spreadsheet, and check the exact text before sharing it. Work offline in one HTML file or use the same renderer from an MCP client.

[简体中文](README.zh-CN.md) · [MCP setup](adapter/README.md) · [Test evidence](docs/testing.md) · [MIT](LICENSE)

![An editable field guide instruction and its finished system prompt](docs/preview.png)

## Start in the browser

1. Double-click **LXPromptAcanthus.html** in a current desktop Chrome or Edge browser. No installer, server, account or Node.js is required for the page.
2. Change **place** in the example. The highlighted words in **Live preview** change with it. Click **Copy prompt** or **Save TXT** for plain text. If clipboard access is blocked, use Ctrl+C or ⌘C on the selected preview.
3. Choose **New** for a clean start. Type `Explain {{topic}} for {{reader}}.` in the editor. Fill the two fields. Use the sliders button beside a field to choose a type, require a value, set a default or supply choices.
4. Use **Save template** to keep the instruction and rules in JSON. This includes defaults and excludes entered values and the batch table. **Open** reads a saved template JSON or a UTF-8 TXT file. Save your work before closing the tab.

**Alt+/** finds a control. Enter moves focus, Esc returns. The page starts in English. Select **简体中文** to switch without replacing your work. Only an explicit language choice is remembered where local browser storage permits it. **Date & time** inserts a fixed local timestamp at the cursor.

## Make several prompts

Choose **Batch table**. Paste spreadsheet cells or load a UTF-8 CSV or TSV. Start with the exact field names. For the two-field instruction above, try

```csv
topic,reader
"Tides, waves and currents",visitors
Kelp forests,students
```

Use a tab in the header for TSV. Quote cells containing delimiters or newlines and double any embedded quotes. Data row 1 follows the header. Select a diagnostic to focus its location. Repair structural errors first. When an individual value is invalid you can still browse other valid rows. **Save TXT** takes the selected row. **All as JSON** saves ordered `{row,text}` entries when every row passes.

## Rules and limits

- Repeat a name to reuse its value. Double braces are reserved. Names are case sensitive, start with a letter or underscore and contain up to 64 letters, numbers or underscores. Chinese names are supported. Avoid `__proto__`, `prototype` and `constructor`.
- Default type is text. Number checks for a finite decimal, date uses YYYY-MM-DD and choice requires an exact option. Use one option per line, up to 64 unique choices of 256 UTF-16 units each. Fields start as required. Missing or blank input uses a nonblank default first. Otherwise a required field fails and an optional one becomes empty.
- Values are inserted once. There are no expressions, model requests, automatic clock updates or external integrations in the page. Review the output before pasting it into a model. The renderer cannot validate the meaning or safety of instructions.
- Up to 64 fields, 512 occurrences, 500 data rows and 2 MiB per imported file. UTF-16 limits are 32,000 units per template, 8,192 per field value, 1,000,000 for table input and 1,000,000 for total rendered text. Browser text areas normalize line endings to LF. Use smaller batches for large prompts.
- The page uses files you select, browser downloads and clipboard write on request. It has no telemetry or network requests. Keep sensitive information out of saved defaults and exports. Your browser and clipboard manager may keep their own history.

## Use with an agent

Extract **LXPromptAcanthus-Adapter.zip**. In a local MCP stdio client set command to `node` (Node.js 22+) and provide the full extracted path of `main.cjs` as one argument. Keep `core.cjs` beside it. Reconnect and call `lxpromptacanthus_inspect` or `lxpromptacanthus_render`. See [setup and sample requests](adapter/README.md). The client controls what is sent to a model.

## Build and test

With Node.js 22+ in the source folder, run `node build.cjs`, then `node --test tests/core.cjs tests/adapter.cjs`. No runtime packages are needed. Browser tests additionally use Playwright and installed browsers. See [reproduction steps and platform coverage](docs/testing.md). To roll back, keep a copy of the previous files and reopen that copy. No installation or background process is required by the page.
