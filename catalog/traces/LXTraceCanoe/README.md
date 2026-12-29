# LXTraceCanoe 0.1.1

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Trace an agent’s recorded file requests back to their results and original log lines. Inspect one path across retries or share a report with file aliases, all in a single offline HTML file.

[简体中文](README.zh-CN.md) · [Test evidence](docs/testing.md) · [Rights](RIGHTS.md)

![Sample log with an interactive event river, a file index and request outcomes](docs/preview.png)

## Start

1. Double-click **LXTraceCanoe.html** in a current desktop Chrome or Edge browser with JavaScript enabled. No installation, account, server or internet access is required.
2. Explore the synthetic log first. Select `src/auth/session.ts` and expand its denied edit. The request is on line 33 and its result is on line 34.
3. Choose **Open JSONL** for a single UTF-8 `.jsonl` or `.ndjson` file, or **Paste** one JSON object per line and choose **Analyze log**. The paste box masks text. A failed import preserves the previous view. Cancel closes and clears the paste box.

Use **Reset** to remove filters. **Clear log** drops the current view from memory. **Load sample** replaces it with the demo. Reopening starts with the sample. English is the default. Choose **简体中文** or **English** to switch without losing work. The language choice is the only preference saved by this page, where browser storage is available.

## Read the trace

The event river uses **request order**, with UTC labels where available. Horizontal distance does not measure elapsed time. Select a point to open that call, or filter the timeline by path, source or outcome. The two numbers on each row refer to the original one-based request and result lines. Blank lines count. Use those line numbers in your own editor. Several blocks may share a line.

| Input | Recognized requests | Result |
| --- | --- | --- |
| Claude Code JSONL | Assistant `message.content[]` blocks of type `tool_use` for `Read`, `Edit`, `MultiEdit`, `Write` and `NotebookEdit` | User `tool_result` blocks matched by `tool_use_id` |
| Codex rollout JSONL | `response_item` with `function_call` for `view_image`, `read_file` or `apply_patch`, and `custom_tool_call` for `apply_patch` | Corresponding output family matched by `call_id` |

- Only explicit file fields and literal patch file headers count. An update with a move can list both paths. One call can appear under multiple paths. Matching is case sensitive and preserves spelling. No filesystem lookup, path expansion or directory traversal occurs.
- Import one session at a time. Pairing uses the source, tool family, available session ID and call ID across the input, regardless of arrival order. Missing or repeated IDs remain unclear. A result without a request appears in **Log issues**, alongside malformed rows. Unrelated messages are ignored.
- **Success**, **Failed** and **Denied** describe recorded tool outcomes. Claude results use the error flag and the normal non-error content convention. Codex results use status fields or structured exit codes. A small set of English and Chinese rejection prefixes distinguishes denials from other errors. Unrecognized wording can be classified differently. **Returned** means the outcome is inconclusive. **No result** means no matching output was found.
- **Unknown** keeps indirect and unsupported calls separate, including Shell commands and calls without usable paths. The viewer cannot verify log authenticity, actual disk effects, completeness, timing or intent. It does not decrypt data.
- Limits per input are 16 MiB, 200,000 physical lines and 50,000 tool events. Paths over 4,096 UTF-16 units, URLs and unsafe control characters are excluded. Fields may change in future log formats.

## Privacy and sharing

Only open logs you are allowed to inspect. The page reads the file you pick or the text you paste. It does not run commands, open referenced files, contact services or render conversation text, reasoning, command arguments or raw results. Literal path fields are visible locally and can contain sensitive information. Browser clipboard history, downloads and screenshots are outside the page’s control.

**Export redacted** previews the first calls and saves `LXTraceCanoe-redacted.json` via the browser. The full report includes all calls regardless of filters. File aliases such as `F001` are consistent within the report. Input filenames, paths, IDs, line numbers, timestamps, log issues and payloads are omitted. Call order, provider, operation, outcome and repeated file relationships remain. Review the file before sharing. The export is a summary and cannot be imported as a log.

## Source and tests

`LXTraceCanoe-Source.zip` contains the source and this same HTML. Extract the ZIP before running commands. Node.js 20 or later is needed only for development. From the extracted project root run the following commands.

```sh
node build.cjs
node --test tests/core.cjs
```

The build uses Node built-ins to inline `src/` and `icon.svg` into the root HTML. Browser checks need separately available Playwright and desktop browsers. See [testing](docs/testing.md). `SHA256SUMS.txt` lists the HTML and source archive checksums. This first version has no data migration. To change versions, keep the old HTML and open the desired file.

MIT · Copyright 2026 xytlx
