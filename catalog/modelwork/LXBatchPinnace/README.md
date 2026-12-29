# LXBatchPinnace 0.1.1

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Prepare model batch files and pair out-of-order outputs with their original rows. Inspect requests, split by byte and row limits, and rebuild just the failures you choose. Everything runs locally.

[简体中文](README.zh-CN.md) · [Command line](adapter/README.md) · [Test record](docs/testing.md)

## Start

Double-click **LXBatchPinnace.html** in a current desktop browser with JavaScript enabled. No server, API key, extension, account or installation is needed. The initial interface is English. Switch to 简体中文 at the top right without losing selections. Only an explicit language choice is kept in local storage when available. The page reloads with sample data.

![English batch builder with file grouping and a row preview](docs/preview.png)

**Try it first.** The built-in example contains 12 synthetic prompts. Open **Match results** and choose **Try sample results**. Inspect the counts, select SEA-003 and export one retry. No model is called.

## Use your own files

1. Choose **Import source**. Select a UTF-8 .csv with unique headers or a .jsonl with one object per line. Quoted commas, doubled quotes and multiline CSV fields are supported. Blank lines are skipped. Use top-level keys and a nonempty string prompt. Put precise decimals, long numbers and leading-zero IDs in strings.
2. Set the model, endpoint, ID and prompt columns. Text only. The two options generate POST entries for `/v1/chat/completions` (one user message) and `/v1/responses` (string input). Each request file uses one model. Pick a unique string or safe integer key, or generate sequential IDs. This tool requires 1–128 UTF-16 units without spaces or control characters. Matching is exact and case-sensitive. An integer ID becomes a string.
3. Click a row to inspect the request. Set limits up to 50,000 requests and 200,000,000 bytes per file. The UTF-8 count includes each final LF. Oversize rows block export. **Export batch** downloads batch.zip. Extract the ZIP. Keep **map.json** private with the batch. Only requests-NNN.jsonl files are request inputs. Processing by a provider is a separate operation outside this tool.
4. In **Match results**, open the matching map.json or use the current batch. Select all success and error JSONL files together. A new selection replaces previous results. The file numbers in diagnostics follow selection order. Changing settings clears matching state. Never combine different batches with reused IDs. The program cannot detect a wrong map if IDs happen to match.
5. **Export report** writes joined.jsonl with source fields and response envelopes, joined.csv for review, and issues.json with missing IDs, duplicate groups, unknown groups and invalid line locations. CSV prefixes formula-like cells with an apostrophe. Check untrusted text before spreadsheet import and use JSONL to retain the original values.
6. Inspect the error before selecting a retry. **Export retry** writes retry-NNN.jsonl with the original requests and retry-map.json for pairing that subset. No retry runs automatically.

## Reading results

One row per source stays in source order. A unique 2xx response with a body is a success unless the body reports a failure, cancellation or incomplete state. Top-level errors and non-2xx statuses count as failures. The preview prefers text and falls back to the body. An ID with multiple hits is quarantined even if the values agree. Missing means no usable hit. Malformed records also appear under Invalid. Unknown and duplicate counts are per distinct ID and may overlap. The colored strip compares these diagnostic counts. Do not add them to infer the number of requests.

## Files and limits

- The standalone HTML is sufficient. **LXBatchPinnace-Adapter.zip** is the separate Node.js 20+ CLI with examples. Extract it and run `node main.cjs --help`. **LXBatchPinnace-Source.zip** contains both implementations. Compare downloads against SHA256SUMS.txt.
- Reads only files you choose. Downloads are local. No telemetry or credentials. Maps include every source column and reports may contain sensitive text. Close the page to discard the in-memory workspace. Keep the original source and export before switching batches. Keep a previous HTML copy to roll back. Map format is pinnace/1.
- Uses memory for whole files. Split large inputs first. The browser uses uncompressed ZIP32 with at most 65,535 entries including the map. Very wide reports above five million source cells are rejected. JSON uses JavaScript numeric precision. Keep nested objects shallow. Duplicate JSON keys and numbers outside the safe magnitude are rejected.
- No account limits, token counts, model support or server acceptance are checked. See the [Batch guide](https://developers.openai.com/api/docs/guides/batch) before processing elsewhere. The example model is editable.

## Development

Run `node build.cjs` from the extracted source root to rebuild LXBatchPinnace.html. Run `node --test tests/core.cjs tests/adapter.cjs`. The build and these tests use only built-in modules. The optional browser tests use an existing Playwright installation. See [testing](docs/testing.md). MIT, copyright 2026 xytlx. [Rights and compatibility](RIGHTS.md).
