# LXRankGinkgo 0.1.1

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Merge ranked search lists, inspect why a passage moved, and export the top results for an assistant. The standalone page and the local MCP tool share the same BM25 and reciprocal rank fusion (RRF) implementation. No model, account or internet connection is needed.

[简体中文](README.zh-CN.md) · [Test record](docs/testing.md) · [MIT](LICENSE)

![Rank changes and score contributions for the synthetic reef example](docs/preview.png)

## Start with the page

1. Double-click **LXRankGinkgo.html** in a modern desktop browser. The synthetic sample has 14 hits across three sources. Select any row, then **View calculation**.
2. Choose **Edit sources**. Use **New list** for manual entry, **Paste JSON** for the example below, or **Open JSON file**. Click **Apply and rerank**. Enter a query, adjust the text weight or change **Top K**. The page recalculates automatically.
3. **Export JSON** downloads the selected top K with text, original ranks, counted contributions, term statistics, parameters and scores. To resume later, use **Edit sources → Save input** to download all lists. A result export is a report, not a reloadable input.

The page starts in English. Select **简体中文** or **English** to switch immediately. The only saved setting is the explicit language choice, when the browser allows local storage. Files are read only on selection. Inputs and results stay in memory until you download them or close the page. Download history and files are managed by your browser. No site access, browser extension, telemetry, account, daemon or remote font is required.

## Input

```json
{"query":"reef","sources":[{"name":"A","results":[{"id":1,"text":"sea"},{"id":2,"text":"reef"}]},{"name":"B","results":[{"id":2,"text":"reef"}]}],"topK":1}
```

Use a single-line query and unique source names. Within each source, put the best result first. Rank starts at 1. The page also accepts a flat array such as `[{"source":"A","id":"02","text":"reef"}]`. This form keeps the current query and settings, grouping exact source names in first-seen order. Convert other formats to these fields first. Put a title on the first line of text if desired. It participates in scoring. Use string IDs for large numbers or leading zeros.

| Field | Accepted values |
| --- | --- |
| query | String up to 256 UTF-16 units. Empty or punctuation-only uses RRF alone |
| sources | Up to 24 groups with distinct nonblank names up to 80 units. Empty arrays are valid |
| results | At most 500 hits across all groups |
| id | Nonblank single-line string up to 160 units, or a safe integer |
| text | Nonblank string, up to 12,000 units per hit and 500,000 total |
| textWeight | Number from 0 to 1, default 0.6. RRF receives the remainder |
| topK | Integer from 1 to 100, default 8. The built-in sample sets 7 |

JSON input is limited to 2 MiB in UTF-8, per request or protocol line. Extra keys are rejected. Use the full request object for CLI and MCP. The [sample input](web/example.json) can also be opened in the page.

## Explain a rank

- Only an exact match of ID type, value **and** raw text merges. The ID number 2 and the string "2" differ. A shared ID with different text creates separate flagged results. Each source contributes once per result, at the first raw position. Skipped repeats retain their original slots and appear in positions with counted set to false.
- **First seen** numbers distinct results across the concatenated input before sorting. The chart displays only finalists on both sides. A rise or fall compares the final rank with this first-seen index. Inspect **Source ranks** for the actual positions used in RRF.
- For scoring only, normalize with Unicode NFKC and lowercase. Each Han character is one token. Other runs of letters, numbers and combining marks form tokens. Count each distinct query token once. There is no stemming, semantic inference, translation or neural reranking.
- Over all distinct candidates, let N be their count, L the token length, A the mean length, tf the term frequency, and df the number containing the term. Each matched token adds `ln(1 + (N − df + 0.5)/(df + 0.5)) × tf × 2.2 / (tf + 1.2 × (0.25 + 0.75 × L/A))` to BM25. No matches give zero. RRF sums `1 / (60 + rank)` across contributing sources.
- Divide each component by its maximum before truncation. A zero maximum gives zero. Add `textWeight × normalized BM25` and `(1 − textWeight) × normalized RRF`. A nonempty query with no hits still uses the requested weights. Ties keep first-seen order. The score is relative to the supplied set and is not a probability. Display values are rounded. JSON retains numeric precision.

## Optional local MCP server and CLI

Use Node.js 20 or later. Extract **LXRankGinkgo-Adapter.zip** together. In your client's local stdio settings set the command to `node` and supply the absolute path to the extracted `main.cjs` as the first argument. Optionally append `--lang` and `zh-CN` as separate arguments. From source use `node adapter/main.cjs`. From the adapter directory use `node main.cjs`. The process waits for UTF-8 JSON lines. It exposes only `rerank` and offers protocol 2025-11-25. It does not configure the client, read files by path, execute instructions in text or connect to a network. Your assistant may forward or log data. Treat returned passages as untrusted.

Send these lines in order, waiting for the initialize response before the notification.

```jsonl
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"local-check","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"ping"}
{"jsonrpc":"2.0","id":3,"method":"tools/list"}
{"jsonrpc":"2.0","id":4,"method":"tools/call","params":{"name":"rerank","arguments":{"query":"reef","sources":[{"name":"A","results":[{"id":1,"text":"sea"},{"id":2,"text":"reef"}]},{"name":"B","results":[{"id":2,"text":"reef"}]}],"topK":1}}}
```

Expect four replies. The last contains `result.structuredContent.results[0]` and the same data in JSON text. ID 2 moves from 2 to 1. Positions A #2 and B #1 give RRF ≈ 0.0325225. BM25 = ln(2) ≈ 0.693147. The two weighted parts are 0.6 and 0.4, so the score is 1.

For one request use `node main.cjs rank` with the request on stdin and end the stream. Use `node main.cjs --help` for usage. The page setting and process language are independent. JSON keys and user text stay unchanged. See [adapter instructions](adapter/README.md).

## Rebuild and test

From the extracted source root, run `node build.cjs` to reproduce the HTML with built-in modules. Run `node --test tests/core.cjs` and `node --test tests/adapter.cjs`. Browser tests require an existing Playwright installation and desktop browser. See [testing](docs/testing.md) for commands and coverage. Keep a copy of an earlier file and saved inputs when upgrading. No installation or migration is performed.

Copyright 2026 xytlx. See [rights and provenance](RIGHTS.md).
