# LXCacheRipple

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Find the first change between two model request prefixes and check it against recorded cache reads and writes. Try a local edit, compare the byte offset again and export positions without including prompt content.

[简体中文](README.zh-CN.md) · Version 0.1.1 · [Testing](docs/testing.md) · [MIT](LICENSE)

## Start

Double-click **LXCacheRipple.html** in a current desktop browser with JavaScript enabled. No installation, account, server, network or API key is required. The first screen uses six synthetic requests. Select **简体中文** or **English** at any time.

1. Select **Import requests**, paste a JSON array or JSONL, or select one or more UTF-8 files. Select **Compare requests**. A file may hold a single request if the combined input contains two or more. File-list order is retained.
2. Choose A and B with the selectors. The request list on wide screens compares a row with the preceding request. Select a block, then **Inspect block** to see both versions. **First change** returns to the first differing block.
3. Select **Try an edit**, revise B and choose **Compare edit**. The trial updates the prefix, while the time and cache table continue to describe the original pair. **Undo edit** restores B. Changing B, swapping, loading new input or closing the page discards the trial.
4. **Export positions** downloads one JSON report for the displayed comparison, including an active trial. It contains only one-based request numbers, a zero-based first byte offset (null for equal prefixes) and one-based changed block positions. Review even these structural details before sharing.

![English workspace showing an offline sample comparison](docs/preview.png)

## Input example

Each JSONL line is a complete object. This synthetic example has a 300-second gap, a different last character and a missing creation count in the second record.

```json
{"timestamp":"2026-04-18T09:00:00Z","request":{"system":"Survey","messages":[{"role":"user","content":"Pier A"}]},"usage":{"cache_read_input_tokens":0,"cache_creation_input_tokens":120}}
{"timestamp":"2026-04-18T09:05:00Z","request":{"system":"Survey","messages":[{"role":"user","content":"Pier B"}]},"usage":{"cache_read_input_tokens":120}}
```

- A body may be direct or nested under `request`, `body` or `request.body`. Include a system string or array, an array of tool objects or messages with a role and string or block content. Assistant tool calls with null content are supported. Validation checks structure only. Standalone usage events must be joined to their requests before import.
- For each counter the first present field wins. The search checks `usage`, `response.usage`, `response.body.usage`, `message.usage`, the record, nested request or body usage, then body fields. **Read** uses `cache_read_input_tokens` and **Created** uses `cache_creation_input_tokens`. Only nonnegative safe integers are shown. Unknown and zero are distinct.
- Supply `timestamp`, `time` or `created_at` on the record, or `timestamp` in the request or body. Use ISO date-time with seconds and a time zone, or a nonnegative integer Unix time in seconds (below 100 billion) or milliseconds. Timing uses millisecond precision. The simulation checks whether 0 ≤ B − A < TTL. Reversed or unknown times do not produce an in-window result.
- Input limits are 2 MiB total, 500 requests, 3,000 blocks per request, nesting depth 64 and 100,000 JSON values per document. Duplicate object keys are rejected. Split larger logs. Multiple files are compacted for the input view.

## What the result means

The comparison projects only `system`, `tools` and `messages` into a compact JSON object in original field order. Whitespace outside strings is removed. Key order, escapes, number spelling and string content remain significant. Other settings are excluded. A different `model` field produces a warning. This local representation is independent of provider serialization, cache keys, eligibility, tokenization and billing. The result cannot establish the cause of a cache miss.

The exact prefix counts UTF-8 bytes from offset zero, including JSON punctuation. It can end within a multibyte character. The percentage divides by the longer projection. The waveform samples adjacent byte changes for orientation. The marker uses the exact comparison. The inspector uses JSON Pointer escaping and displays `/` for the root. A field-order label identifies the first divergence and does not guarantee that all other values match.

Rows align by position. Array content is displayed as a message header with an empty content array followed by individual blocks. Row byte sizes exclude outer separators. A later equal row does not extend the prefix. Inserting a block can move all following rows.

## Privacy and development

Files are read only when selected. The page treats input as text and makes no network requests. Original files are never modified. Only an explicit language choice is saved in browser storage when available. Invalid or unavailable storage falls back to English on reopening. Browser download history and files remain under your control. Use data you are permitted to inspect.

For the source package, extract it first. Run `node build.cjs` with Node.js 20+ in the project root to regenerate the standalone file using built-in modules. Run `node --test tests/core.cjs` for the dependency-free tests. Browser checks need a separate Playwright setup as described in [testing](docs/testing.md). See [rights](RIGHTS.md) for distribution terms.
