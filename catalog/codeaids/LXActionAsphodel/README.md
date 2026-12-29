# LXActionAsphodel

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Find the first warning or error in a build log, see its job and step, and save the surrounding lines. Use the offline desktop file for review, a Node pipe for live input, or one local MCP tool for fragments.

[简体中文](README.zh-CN.md) · [Test results](docs/testing.md) · [Rights](RIGHTS.md)

![The sample build in the offline viewer](docs/preview.png)

## Inspect a log in three steps

1. Double-click **LXActionAsphodel.html** in a recent desktop Chrome or Edge. No installation, account, network connection or Node runtime is needed. The initial 72 lines are synthetic. English is the default. **简体中文** changes only the interface and human-facing labels. The page remembers an explicit choice in local storage when available.
2. Click **Open log** and select a UTF-8 text file, or choose **Append text**. The first paste replaces the sample. Later pastes append. For split chunks, check **Keep the last unfinished line** until the last paste. An empty paste with the option off finishes a held line. Cancel a replacement prompt to keep your work.
3. Click **First issue** for the earliest warning or error in arrival order. The sample goes to warning #9. Next goes to error #16 in Build client / Check size budget. **Save summary** writes the selection and up to two neighboring lines on either side as escaped text. **Export events** saves the entire loaded event table plus any pending fragment as JSON, regardless of filters or playback. The downloaded JSON is for analysis. Keep the original text for reimport.

The job rail, level selector and case-insensitive search filter the view. The chart covers all currently revealed lines. Bars group adjacent lines according to available width. Tall colored bars mark issues, with errors taking precedence. Other heights reflect message length. Use the left and right arrows on the chart, Enter to jump, up and down in the log to inspect lines, and Escape to close the details. Global issue jumps reset filters.

**Replay** starts from the beginning at four lines per second at 1×. **Pause** stops playback. Toggle **Following** off to inspect earlier lines while new ones accumulate. Click the unread count to return to the latest line. The page reads snapshots and pastes. It does not tail files or connect to the adapter.

## Stream from a local process

Extract **LXActionAsphodel-Adapter.zip**, open a terminal in the extracted folder and use Node.js 20 or newer. No package install is required. From source, enter the `adapter` folder first. This synthetic pipeline is self-contained.

```sh
node -e "console.log('Job: client');console.log('Step: test');setTimeout(()=>console.log('ERROR: budget'),750)" | node main.cjs --stream
```

Expect three JSON lines. The first two can arrive before the delayed error. Line 3 has `job="client"`, `step="test"`, `level="error"`. Feed the UTF-8 standard output of a trusted build in place of the first command. A newline commits a record immediately. EOF commits a nonempty tail. Upstream buffering can delay arrival. Exit code 1 indicates rejected input, 2 invalid options. Use `node main.cjs --help` or `node main.cjs --lang zh-CN --help`. Machine keys stay stable.

## Connect an MCP client

1. Check `node --version` and extract the adapter. In your client's local stdio server settings, set command to `node` and the first argument to the absolute path of the extracted `main.cjs`. From a source checkout the equivalent launch is `node adapter/main.cjs`. Omit `--stream`. Add separate arguments `--lang` and `zh-CN` for Chinese descriptions and errors. Settings are per process. No client files are modified.
2. For clients using the following configuration shape, replace the placeholder with the actual path. Use forward slashes or JSON-escaped backslashes. Reconnect and look for **segment_log**. The host handles initialize and notifications/initialized over newline-delimited JSON-RPC 2.0, version 2025-11-25.
3. Send only a sanitized fragment. A sample request after initialization follows the configuration.

```json
{
  "mcpServers": {
    "build-log": {
      "command": "node",
      "args": ["<absolute-path-to-extracted-main.cjs>"]
    }
  }
}
```

```json
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"segment_log","arguments":{"chunk":"Job: client\nStep: test\nERROR: budget","final":true}}}
```

Expected `result.structuredContent` has three `events`, `summary.errors=1`, `summary.first.line=3`, `summary.first.step="test"` and context lines 1–3. The same result is available as JSON in `content[0].text`. For a live sequence, omit `final` until the last chunk and send the previous opaque `state` back unchanged each time. Only new events are returned. Counts and the first issue's context accumulate. Omit state for a fresh stream. See [adapter details](adapter/README.md).

## Boundaries and privacy

- Input grammar includes `Job: name`, `Step: name`, `[job: api] [step: test]`, three tab-separated fields (job, step, message), ISO or clock prefixes, Actions group/endgroup, warning/error markers and common plain-text failures. Job changes by tag restore that job's step and groups. Bare lines follow the active job. Untagged parallel lines cannot be attributed reliably. Classification is heuristic and adjacent lines can belong to another job.
- Limit each line to 8,192 UTF-16 units, names to 160, jobs to 64 including the unnamed job and group depth to eight. The page accepts up to 4 MiB per file, 4,194,304 text units in a session and 40,000 lines. Split oversized files before opening them. The CLI has no session line cap. LF and CRLF are supported. NUL is rejected.
- Logs are text. The application runs no log commands, follows no links and accesses no repository, credentials or remote logs. JSON escapes protect runner markers on output. **This is not redaction.** Exports and state may include secrets. Review them before sharing and never execute decoded log text. An MCP client may forward data to its own provider.
- Only explicit downloads persist logs through the page. Closing or reloading loses unsaved work. To remove the utility, remove the local files and any server entry you created.

## Source

Version 0.1.1 · MIT · Copyright (c) 2026 xytlx. **LXActionAsphodel-Source.zip** contains the complete project. **SHA256SUMS.txt** covers the three deliverables. Run `node build.cjs` for a byte-identical standalone HTML using built-ins, then `node --test tests/core.cjs tests/adapter.cjs`. Browser tests use separately supplied Playwright. See [testing](docs/testing.md).
