# LXSeriesKestrel

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion. Series can be distinguished by both color and line pattern, including in the legend.


Create a static SVG that puts columns and lines on the same categories with explicit units, a shared zero and a warning for independent scales. Use a single offline HTML file or give a local assistant the same recipe.

[简体中文](README.zh-CN.md) · 0.1.1 · [MIT](LICENSE)

![Offline chart editor with fictional monthly orders and conversion rates](docs/preview.png)

## Make a chart

1. Double-click **LXSeriesKestrel.html** in a modern desktop browser. No installation, server, account or network is required. Try **Load sample** or choose **Import data** and paste a table with headers. You can also select a UTF-8 CSV, TSV or JSON file.
2. Check the category, fields, units and left/right scales in **Chart settings**. A plain table starts with suggested mappings and unit `1` (dimensionless). Replace it with the actual unit. Use **Data table** to fix cells and check exact numbers. Click a series name to toggle it. **Hide legend** only hides the key.
3. Click the chart title to edit it. **Export SVG** downloads the visible plot to your browser's download location. **Save recipe** keeps all rows, hidden fields and settings in JSON. Use **Import data** to reopen that file. Save before closing or refreshing.

The first session uses English. Only a manual selection of English or 简体中文 is remembered locally when storage permits. Original data, units and titles stay as entered. Closing the page discards in-memory work. There is no automatic upload, clipboard read or filesystem access. Exported files can contain sensitive labels and values. Check them before sharing.

## Data rules

- Use 1–120 rows, 2–16 unique headers (up to 48 characters), 1–4 different series, and a separate category field. JSON rows must share keys. Use single-line plain text, numbers or null. A cell can contain up to 160 characters, a title 72 and a unit 16, measured in UTF-16 code units. Input is capped at 512 KiB and serialized rows at 520,000 bytes.
- Use decimal numbers without thousands separators or a percent sign. Enter `4` with the unit `%` for four percent. Nonzero magnitudes range from 1e-9 to 1e12. Blank or null values leave gaps. Every series needs at least one number. Each visible axis needs one consistent unit. There is no unit conversion.
- Categories follow row order at equal spacing. Columns are grouped. Both linear axes include zero. Dual axes can make unrelated trends look similar. Read the values against their own scales. Very different magnitudes on one axis can hide smaller changes. Labels can be shortened or sampled. A # number identifies the original row when category captions would coincide. The table retains all values.
- Optional recipe fields are `title`, `legend` (boolean) and `hidden` (per series). A recipe must have at least one visible series. Repeated JSON keys, invalid control characters, dynamic styling and path parameters are rejected. The SVG contains escaped text and no scripts or external resources.

## Connect a local assistant

Only this option needs Node.js 20 or later. Extract **LXSeriesKestrel-Adapter.zip**. In an MCP client that supports stdio, manually set the command to `node` and the first argument to the absolute path to the extracted `main.cjs`. Add separate arguments `--lang` and `zh-CN` for Chinese messages and SVG axis text. The default is English. The adapter runs on standard input and output. It does not configure a client, read input files, store user content or open a network port. Check your client's own data policy.

From source run `node adapter/main.cjs`. From the extracted adapter run `node main.cjs`. For one chart without MCP, run `node main.cjs --render` and supply one recipe JSON on stdin, ending with EOF. The output is SVG. See `node main.cjs --help`.

The service negotiates MCP 2025-11-25. Send one UTF-8 JSON-RPC message per line, waiting for the initialize response before the notification. Use the following fictional example. The `arguments` object is also a complete recipe.

```jsonl
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"probe","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/list"}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"render_chart","arguments":{"x":"Month","data":[{"Month":"May","Sales":10,"Rate":2},{"Month":"Jun","Sales":20,"Rate":4}],"series":[{"field":"Sales","type":"bar","axis":"left","unit":"pcs"},{"field":"Rate","type":"line","axis":"right","unit":"%"}]}}}
```

Response 3 contains an SVG string in `result.content[0].text` with two bars (10 and 20 pcs), two points (2 and 4%) and a dual-axis note. Save the decoded string as an SVG. Each request including the envelope must fit within 512 KiB. Client output limits can truncate large charts. For transport errors inspect `error`, for chart validation inspect `result.isError`. Correct the request and retry.

## Build and verify

The source archive includes the ready HTML. Run `node build.cjs` in its root to rebuild it deterministically with Node built-ins. No npm install is needed for the app or the core and adapter tests.

```sh
node --test tests/core.cjs
node --test tests/adapter.cjs
node tests/browser.cjs "<absolute path to LXSeriesKestrel.html>" msedge
node tests/browser.cjs "<absolute path to LXSeriesKestrel.html>" chrome
```

Only browser tests require Playwright and the named browser. See [test evidence](docs/testing.md) and [rights](RIGHTS.md). To remove the tool, close it, remove its optional client entry and delete the files you extracted. Keep your recipes.
