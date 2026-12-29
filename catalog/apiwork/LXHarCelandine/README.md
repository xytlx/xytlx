# LXHarCelandine

Convert saved HTTP results into a redacted HAR 1.2 file, inspect the request waterfall and see which records could not be included. Processing runs offline. No traffic is captured, replayed or sent.

[简体中文](README.zh-CN.md) · [MCP adapter](adapter/README.md) · [Test evidence](docs/testing.md)

![Example waterfall with a selected request and two skipped records](docs/preview.png)

## Open the standalone page

1. Double-click **LXHarCelandine.html** in a modern desktop browser. No server, account, extension or package install is needed. The first view uses a built-in example. Select **简体中文** for Chinese.
2. Select **Open file** for a UTF-8 file or **Edit / paste** to replace the example and **Check records**. The editor shows original unmasked input. Cancel to discard draft changes. A successful import replaces the in-memory session. The original file stays intact.
3. Choose **Skipped** to see errors and source numbers. Correct them in the editor if needed. Choose **Export HAR** for all ready records and **Download omission report** for the separate JSON report. A filter changes only the view. When nothing is ready, only the report is available.

Use **Alt+/** to find an action. Enter focuses the matching control. Escape closes the search. The page stores only an explicit language choice locally, if allowed. Closing the page discards unsaved input. Browser download and clipboard settings apply.

## Input contract

Use a JSON object, a JSON array of objects or JSONL with one object per nonblank line. Limits are 2 MiB (UTF-8) and 2,000 records. Map runner-specific exports into this schema first. Extra fields are ignored.

```json
{
  "method": "GET",
  "url": "https://shop.example/v1/books?sort=title",
  "headers": { "Accept": "application/json" },
  "startedDateTime": "2026-06-18T09:41:12.140Z",
  "durationMs": 120,
  "timings": { "connect": 20, "send": 5, "wait": 83, "receive": 12 },
  "httpVersion": "HTTP/2",
  "response": {
    "status": 200,
    "headers": [{ "name": "Content-Type", "value": "application/json" }],
    "body": "[]"
  }
}
```

| Field | Rule |
| --- | --- |
| method, url | HTTP token up to 32 characters and absolute HTTP(S) URL up to 8,192 characters and 128 query components. URLs are normalized by the URL parser. |
| startedDateTime | Valid date and time, year 1000–9999, seconds required, optional 1–3 fractional digits and Z or ±HH:MM. |
| response.status | Integer 100–599. An HTTP error status is still a valid result. |
| durationMs, timings | Supply a total or the three phases send, wait and receive. All durations are finite, nonnegative milliseconds up to 24 hours. Optional blocked, dns and connect contribute to the sum. Optional ssl must fit inside connect. If both total and phases exist, they must agree within 0.0000001 ms. |
| headers, response.headers | Optional map of single-line strings or array of name/value objects for repeats. Maximum 128 per side with names up to 256 characters. |
| body, response.body | Optional strings. Serialize structured content as text before import. |
| httpVersion | Optional shared HTTP/1.0, HTTP/1.1, HTTP/2 or HTTP/3. |

Try this JSONL to get one entry and one skipped row.

```
{"method":"GET","url":"https://shop.example/store","startedDateTime":"2026-06-18T09:41:12Z","durationMs":136,"response":{"status":200}}
{"method":"POST","url":"https://shop.example/cart","durationMs":18,"response":{"status":201}}
```

The report indexes JSON records from 1 and JSONL by physical line. The optional entry number is a zero-based index into log.entries. It lists row errors, redaction counts and timing provenance. Broken arrays are rejected as a unit. Missing start or duration without complete phases skips the record. A malformed JSONL line does not discard valid neighbors.

## Interpretation and privacy

- Measured timings are kept. Setup groups blocked, dns and connect. Stripes mean only a total was supplied. To fill the required HAR timing slots, the converter stores the total in wait with zero send and receive placeholders. See _timingSource and timings.comment. Never interpret these slots as measured phase durations.
- Header values and query values are masked in both the URL and structured fields where applicable. Bare query tokens, user info and fragments are withheld. No cookie objects are reconstructed. **Check hostnames, paths, field names and timing metadata before sharing.** Redaction cannot guarantee anonymity.
- Bodies are excluded by default. Editing the source or opening a file resets the opt-in. If enabled, both original body strings appear in the HAR, inspector and copied entry. The report contains no bodies. The response content size counts supplied UTF-8 bytes, even if text is hidden. Unknown sizes are -1. Unavailable version, reason, MIME type and redirect strings are blank. There is no binary decoding, page reconstruction or inferred network metadata. Strict viewers may interpret unknowns differently.
- Only process records you have permission to use. The page reads files you select. The optional MCP client receives input and output and may retain them. The adapter does not read supplied file paths or make requests.

## Node.js and development

For MCP, extract **LXHarCelandine-Adapter.zip** and follow the [stdio setup](adapter/README.md). Node.js 22+ is required for the adapter, builds and tests. From the source directory run the following commands.

```
node build.cjs
node --test tests/core.cjs tests/adapter.cjs
node tests/browser.cjs "/absolute/path/to/LXHarCelandine.html" chrome
node tests/browser.cjs "/absolute/path/to/LXHarCelandine.html" msedge
```
Browser tests require locally resolvable Playwright and the named desktop browsers. See [testing](docs/testing.md) for manual checks. Version 0.1.0 is the first standalone release. Keep the previous files when upgrading and reopen them to roll back. [MIT](LICENSE) · [Rights](RIGHTS.md)
