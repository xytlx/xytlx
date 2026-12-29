# LXTokenFritillary 0.1.0

Find the slow parts of one streamed response. Load timestamped output counts to see when the first token arrived, how fast each interval was and where delivery paused. Text-only logs use characters per second.

[简体中文](README.zh-CN.md) · [Local MCP setup](adapter/README.md) · [Test record](docs/testing.md)

![A sample trace with two highlighted delivery gaps](docs/preview.png)

## Open a log

1. Double-click **LXTokenFritillary.html** in a current desktop Chrome or Edge browser. No installation, server or network connection is needed. The initial trace is a synthetic sample. Select **简体中文** for Chinese or **English** to switch back.
2. Choose **Open file** for a local UTF-8 file, or replace the contents of **Event log** and select **Measure speed**. File import runs automatically. Use **Input format** for examples. After editing the threshold, measure again.
3. Switch between **Speed** and **Cumulative**. Select **Stalls** and an interval number to locate the gap. **Export** saves a replayable JSON report or a CSV interval table. Use **Alt + /** to find a control, Enter to focus it or Esc to cancel.

If a row fails validation, fix the indicated event in the editor. Event numbers start at one and exclude the CSV header and blank lines. A failed or edited trace cannot be exported until measured.

## Input

A trace contains one request, one or more deltas and one end. Use 3–4096 events, up to 1 MiB in the page. Times are nonnegative safe integer milliseconds on one clock, in arrival order. Use simple unquoted CSV with the exact header below, a JSON array, or JSON Lines.

```csv
type,ms,tokens
request,0,0
delta,225,2
delta,350,6
delta,500,9
delta,1250,12
delta,1550,18
end,1600,18
```

- `tokens` is the cumulative **output** count (0 to 1,000,000,000), excluding the prompt. A request starts at zero. The end may repeat the count, supply a final increase or omit the count (trailing comma in CSV).
- If only text is available, supply the new fragment in each JSON delta. The unit is a Unicode code point, so combined glyphs can count as multiple characters. No tokenizer is used. If each delta supplies both fields, counts take precedence. Mixed counter types or partly missing counts are rejected.
- For replay, the page also accepts an object with `events` and an optional `stallMs`. Saved character events use cumulative `characters` in place of text. Keep event fields to the ones shown here. Raw provider logs need conversion.

```json
[
  {"type":"request","ms":0},
  {"type":"delta","ms":80,"text":"Hi"},
  {"type":"delta","ms":330,"text":"!"},
  {"type":"end","ms":360}
]
```

## Reading a measurement

**First token** is the time from request to the first observed count increase. Text mode measures the first character. Same-time increases form one arrival. Unchanged counts do not split a gap. The speed step spans two increasing arrivals and equals the increase divided by elapsed seconds. A stall is an entire gap at least as long as the threshold (default 500 ms, range 1–3,600,000 ms). The first wait and the time from last increase to end are separate.

Mean speed divides the output after the first batch by the time from first to last increase, including stalls. Peak is the largest interval speed. With only one arrival both rates are unavailable, so interval CSV is disabled. The CSV example gives a 225 ms first wait, one 750 ms stall, 18 tokens, 12.08 tokens/s mean speed and 50 ms end wait. The step chart shows observed delivery averages. Batching, buffering and transport can affect them. The log cannot establish internal inference timing or the cause of a pause.

## Privacy and files

The page reads only pasted or selected input. It stores only the explicitly chosen language where browser storage allows it. Invalid or unavailable preferences start in English. The editor is temporary. Save results before closing. Exports exclude original text but retain timing and count information. Reopen JSON to recompute from the events and saved threshold. CSV is for inspection. Neither export writes back to the log.

- **LXTokenFritillary-Adapter.zip** is optional. Extract it for a local Node.js 22+ stdio tool. See the bundled README. No npm runtime packages, account or browser permissions are required. Review what your MCP client shares.
- **LXTokenFritillary-Source.zip** contains source, tests and the standalone page. From its extracted project directory, run `node build.cjs` and `node --test tests/core.cjs tests/adapter.cjs`. Browser tests additionally require Playwright and installed browsers.
- **SHA256SUMS.txt** lists the three attachment hashes. Keep older copies separately to roll back. This is the first release.

[MIT](LICENSE) · [Rights and compatibility](RIGHTS.md)
