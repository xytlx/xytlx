# LXTraceSumac 0.1.1

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion. The comparison now uses distinct hues for the two distributions.


Compare measured latency, throughput or other run metrics across groups and trace a suspicious point back to its source record. [简体中文](README.zh-CN.md)

## Open the report

1. Double-click **LXTraceSumac.html** in a current desktop browser. The first view is a synthetic example. Switch between latency and throughput, or select a hollow circle to inspect a sample. English is the default. The top bar also offers 简体中文.
2. Choose **Import data**. Select a UTF-8 CSV or JSON file or paste the example below. Select **Review fields**, confirm the group and measurement columns, then **Analyze**. Choose optional ID, time and unit columns as needed. Use **Field mapping** to correct mistakes.
3. Select groups and sort by median, IQR, name or count. Open **Data checks** to see skipped rows. Review **Group summary** for flags including constants, ties and groups with fewer than five valid values. A single value is both whiskers. With zero IQR, values outside the collapsed fences still count as outliers.
4. Select an outlier in the table or chart. Use Previous and Next for coincident samples. Press Escape to return. **Export** downloads an accessible standalone SVG, a summary CSV or a JSON outlier index for the current selection.

```csv
group,id,value,unit
A,a,1,ms
A,b,2,ms
A,c,3,ms
A,d,4,ms
A,e,30,ms
```

![Example run distributions](docs/preview.png)

The HTML runs locally without a server, network, account or model calls. It reads files you select, requests downloads on command and remembers only explicit language choices if browser storage works. Files stay unchanged. Reloading resets the report. Export before closing or replacing data. A new file location or restricted browser profile can reset the preference.

The chart displays six significant digits. CSV protects formula-like text with a leading apostrophe. SVG includes group labels. JSON includes sample IDs, values, times and locations. Review exports before sharing. Map the unit field for mixed inputs. When switching to another metric, check the unit column or set a new label in Field mapping. Do not mix incomparable measurements. Time is shown as supplied. No benchmarking, causal inference or automatic failure decisions are performed.

## Optional CLI and MCP server

Extract **LXTraceSumac-Adapter.zip** completely. In the folder containing `main.cjs`, use Node.js 20 or later. No npm install, credentials or background service are required. In a source checkout the same folder is `adapter/`. Open PowerShell there and try the following commands.

```powershell
node main.cjs --help
'{"data":"group,id,value,unit\nA,a,1,ms\nA,b,2,ms\nA,c,3,ms\nA,d,4,ms\nA,e,30,ms"}' | node main.cjs --analyze
```

The second command reads one UTF-8 JSON argument object from standard input and prints one report. To analyze your own data, replace the CSV text or supply an array of flat JSON records as `data`. Use `--lang zh-CN` for Chinese help, descriptions and errors. Machine keys, data and issue codes remain stable. For repeated use, retain the language flag in your local launcher or client configuration. The server writes no preferences or files.

For an assistant, add a local **stdio** server in a client supporting MCP 2025-11-25. Set the command to `node` and the first argument to the full path of the extracted `main.cjs`. In clients using `mcpServers`, merge this entry into the existing settings and replace the placeholder. Use forward slashes in JSON paths on Windows. If the client cannot find Node, use the full path of the Node executable as the command.

```json
{
  "mcpServers": {
    "trace-sumac": {
      "command": "node",
      "args": ["<absolute-path-to-extracted-main.cjs>", "--lang", "en"]
    }
  }
}
```

Reconnect the client, find `analyze_runs` and provide only records you intend the client to see. To check the wire format manually, start `node main.cjs` and send these lines in order. Wait for the initialize reply before the notification. Stop with EOF or Ctrl+C.

```json
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"local-example","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/list","params":{}}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"analyze_runs","arguments":{"data":"group,id,value,unit\nA,a,1,ms\nA,b,2,ms\nA,c,3,ms\nA,d,4,ms\nA,e,30,ms"}}}
```

Request 3 returns `result.structuredContent` and a JSON text equivalent. Expect median 3, Q1 2, Q3 4, IQR 2, fences −1 and 7, observed whiskers 1 and 4, and one high outlier with ID `e`, value 30 and CSV line 6. The notification has no reply.

### Arguments and results

- `data` is required. Use UTF-8 header CSV with commas, a JSON array or its serialized text. Quote commas, embedded line breaks and double quotes according to CSV conventions. Keep headers unique. Provide long identifiers as strings.
- `mapping` overrides field detection. Example: `{"group":"tool","id":"request","value":"duration","unit":"u","time":"timestamp"}`. The default columns are `group`, `value`, `id`, `unit`, `time`. The last three are optional. An empty string disables an optional column. Give every mapped field a distinct column.
- `unit` selects the exact unit when several exist. It labels a single-unit dataset when no unit column is mapped. No conversion is performed. `groups` is a nonempty array of exact group names. `sort` supports `median`, `iqr`, `name` and `count` (largest count first).
- `groups` in the result includes counts, Q1, median, Q3, IQR, fences (`lower`, `upper`), whiskers (`low`, `high`) and flags. `issues` lists rejected row locations and reasons. `excluded` counts rows outside filters. `outliers` identifies samples, groups, values, time and side. CSV counts the physical starting line including the header. JSON counts from 1. If IDs are missing, use the locator.
- Errors in tool input return `isError`. Unknown methods and tools return protocol errors. Correct the input and retry. The service consumes a single JSON-RPC object per UTF-8 line, up to 2 MiB. Nothing else is written to protocol stdout.

### Limits and privacy

Use one comparable metric per analysis. Up to 1 MiB of data, 10,000 rows, 64 columns, 60 groups per comparison and 256 UTF-16 code units per field. Measurements must be decimal numbers, zero or absolute magnitudes from 1e−100 to 1e100. JavaScript number precision applies at input and output. For each sorted group, interpolate at zero-based positions (n − 1)p for p = 0.25, 0.5 and 0.75. Comparisons use integer scaling of the parsed numbers' round-trip decimal forms. Only values strictly outside Q1 − 1.5 IQR and Q3 + 1.5 IQR are flagged. A flag calls for review. It does not establish failure or cause.

The adapter accepts inline data only. It does not read paths, contact models, execute input, save data or configure other apps. Your client may log or relay messages under its own policy. Remove sensitive fields before use. To disconnect, remove just this server entry from the client.

## Source and checks

Extract **LXTraceSumac-Source.zip** and open its project folder. Run `node build.cjs` to regenerate the single HTML file with Node built-ins. Run `node --test tests/core.cjs tests/adapter.cjs`. For the optional browser checks see [Testing](docs/testing.md). The desktop targets are Windows and macOS. Windows Chrome and Edge were exercised. macOS was not tested.

This is the first release. Keep the original inputs to reproduce results, and keep copies of the files to revert an update. See [MIT license](LICENSE) and [rights](RIGHTS.md).
