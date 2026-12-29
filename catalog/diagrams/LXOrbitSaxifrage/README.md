# LXOrbitSaxifrage

Turn a three-column flow table into a directed circular diagram, trace feedback and audit node balances without sending your data to a server. Each row gets its own ribbon, including self-loops and repeated pairs.

[简体中文](README.zh-CN.md) · Version 0.1.0 · MIT

![Water reuse example](docs/preview.png)

## Open the app

1. Double-click **LXOrbitSaxifrage.html** in a current desktop browser with JavaScript enabled. The water reuse example is synthetic. No installation, network, browser extension or account is required.
2. Click **Import data**. Paste the example below or open a UTF-8 CSV or TSV, then choose **Apply table**. This replaces the working table and clears filters. A bad row leaves the previous data intact.
3. Click a ribbon or table row to edit. Use **Add flow** for a new row and the undo arrow to reverse a change. Click a node label or balance row to focus on its flows. Rotate with the controls below the chart.
4. Choose **Export SVG** for an editable vector file or **Balance CSV** for node totals. These reflect the current filters. To keep the complete edge list, choose **Edit table** next to Add flow, then **Save table as TSV**. Find downloads in your browser’s download list.

```csv
source,target,value
A,B,2
A,B,3
B,A,1
B,B,4
```

Total flow is 10. B receives 9 and sends 5, so its net is +4. The loop adds 4 on both sides. Filter to repeated pairs and the two A → B entries remain separate.

## Reading the diagram

- Ribbon width at the source is proportional to value. The tip points to the destination. Every source has a categorical color, reused after eight nodes. The small rim ticks are visual guides. Read exact values from the table.
- Feedback covers every edge on a directed cycle except self-loops. A repeated pair has the same source and target in the same direction regardless of amount. The full table determines these flags. The node, category and inclusive minimum filters combine. Totals and net bars use only visible entries. The chart rescales to fit each selection.
- Net is inflow minus outflow. Nonzero values flag possible boundary flows, storage, losses or missing records. They are not proof of a mistake. Total flow counts every transfer, including recirculation.
- Press **Alt+/** to find an action, Enter to move focus and Esc to return. Use Tab and Enter on table rows to edit without a mouse. The guide explains both exports. English is the default. Switch to 简体中文 in the header at any time in the workspace.

## Input, limits and privacy

Use one unit, one row per flow and three ordered fields. A header such as source,target,value or 来源,去向,量值 is optional. Quote fields containing commas and double embedded quotation marks. Empty lines are ignored. Use 1–200 edges, up to 32 nodes, and nonblank single-line names up to 48 Unicode code points. Spaces and case matter. Positive plain decimals through 1,000,000,000 are supported, with at most six fractional places. Text input is limited to 65,536 UTF-16 code units and files to 256 KiB. Use a decimal point and no thousands separators.

The app accumulates integer millionths. Large totals remain exact in the exported CSV. Dense links may overlap and tiny ribbons may be hard to see. Focus on a node or filter the rows. Long labels are shortened on the diagram. Hover for full names. Spreadsheet-like formulas in labels are prefixed with an apostrophe on CSV/TSV export. Check these prefixes before reimporting. Import labels into spreadsheets as text.

Only the explicitly chosen language uses browser storage when available. The app reads files you pick and requests downloads on command. Reloading or closing clears data and undo history (up to 50 changes). Save your work first. Your original files are never modified.

## Optional MCP service and development

Extract **LXOrbitSaxifrage-Adapter.zip** and follow [the stdio guide](adapter/README.md). Node.js 22+ is required for the service and source rebuild. No runtime packages are needed. An MCP client may transmit tool data, depending on its settings.

Extract **LXOrbitSaxifrage-Source.zip** for source and tests. Run `node build.cjs`, then `node --test tests/core.cjs tests/adapter.cjs`. The [test record](docs/testing.md) includes browser commands and manual checks. Version 0.1.0 is the initial release. Removing the local files removes the application. Keep original input tables for recovery.
