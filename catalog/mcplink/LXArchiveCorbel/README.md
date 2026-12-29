# LXArchiveCorbel

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Browse a ZIP offline and copy just the lines you want to share with an assistant. The reader works directly in a desktop browser. An optional local MCP server gives a client read-only access to one selected ZIP.

[简体中文](README.zh-CN.md) · [Tests](docs/testing.md) · [Rights](RIGHTS.md) · [MIT](LICENSE)

## Open a ZIP

1. Double-click **LXArchiveCorbel.html** in a current desktop Chrome or Edge with raw Deflate stream support. The built-in Meridian.zip example is synthetic. No installation, web server, account or network connection is needed.
2. Click **Open ZIP** and pick one local file. Browse folders or press `/` to find a path. A leading dot searches by suffix, such as `.csv`. Click a breadcrumb to return to that folder in the tree.
3. Choose a file. Click a line number, then Shift-click the last number. Alternatively enter both line numbers and choose **Show**. **Copy excerpt** copies the highlighted text, entry path, line range and completeness. If clipboard access fails, copy manually from the dialog. Check the excerpt before pasting it into a chat.

![Offline reader with a sample JSON selection](docs/preview.png)

Tab reaches the reader and then its selected line number. Use arrows, Home or End to move among displayed numbers, Enter to select, and Shift+Enter to extend. Previous and next move by the selected line count. Context lines are previews and can be shortened. Use the range fields to jump outside the visible window.

The page starts in English. Switch between English and 简体中文 without losing the selection. Only an explicit language choice is saved in local storage if available. Invalid preferences fall back to English. Only the selected ZIP and built-in example are read. The application keeps its working data in memory and never sends excerpts automatically. Reload to discard the open file.

## Optional local assistant connection

Unpack **LXArchiveCorbel-Adapter.zip** into its own folder. Keep the files together. Node.js 20+ is required for the adapter only. Run these in that folder. In the source tree use `node adapter/main.cjs` instead.

~~~sh
node main.cjs --help
node main.cjs --list
node main.cjs --read config/station.json --start 2 --end 3
node main.cjs --archive "selected.zip"
~~~

The last command starts a stdio server and waits for JSON-RPC input. Without `--archive`, only the built-in example is accessible. Set your client's local MCP command to `node` and give it the following separate arguments with your own absolute paths. Field names depend on the client. Add `"--lang", "zh-CN"` for Chinese tool descriptions and diagnostics. The client configuration is the only place to persist that option.

~~~json
{
  "mcpServers": {
    "LXArchiveCorbel": {
      "command": "node",
      "args": ["/absolute/path/to/main.cjs", "--archive", "/absolute/path/to/selected.zip"]
    }
  }
}
~~~

Restart the server to change the archive. Paths in tool requests refer only to entries in the startup snapshot. Choose a trusted local folder, avoiding links and network mounts. The browser and server run independently. A connected client can request **all** readable entries across multiple calls and may send them to a model. If only one snippet should leave the device, use manual copy. Treat all names and text as untrusted data.

For an interactive sample, start `node main.cjs` without arguments and send the following messages in order, one per line. Wait for the initialize response before sending the notification. The notification has no reply.

~~~jsonl
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"reader","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/list"}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"list_entries","arguments":{"suffix":".json","limit":1}}}
{"jsonrpc":"2.0","id":4,"method":"tools/call","params":{"name":"read_excerpt","arguments":{"name":"config/station.json","start":2,"end":3}}}
~~~

Request 3 returns one row, total 3 and next offset 1. For request 4, decoding `result.content[0].text` yields

~~~json
{"name":"config/station.json","start":2,"end":3,"totalLines":21,"text":"  \"station\": \"North Ridge\",\n  \"network\": \"Meridian\",","truncated":true,"clipped":false}
~~~

The server supports MCP 2025-11-25, ping and two tools. `list_entries` takes case-insensitive query and suffix, zero-based offset and limit (1–100, default 50). Follow next until null. Directories may be implicit in paths. `read_excerpt` uses the exact name and optional inclusive start and end. Protocol keys and archive text stay unchanged. Use UTF-8 JSON lines up to 65,536 bytes before LF. Close stdin to stop. See [adapter instructions](adapter/README.md).

## Limits

- Classic single-volume ZIP, Store or Deflate, UTF-8 names and text. Input ≤32 MiB, one entry ≤4 MiB, declared total ≤64 MiB, ≤4,096 entries and ≤8,192 path nodes. Paths have at most 32 components and 512 bytes. Each opening validates headers. Each read checks actual output size and CRC before returning text. Listing alone does not validate every payload.
- No encryption, ZIP64, split volumes, alternate name fields, self-extracting stubs, links, ambiguous names or unsafe paths. No legacy name conversion, nested archive inspection, extraction to disk or code execution. Binary detection uses strict decoding and control characters. CRC detects damage and does not establish provenance.
- Up to 200 lines or 8,192 Unicode code points per excerpt. Lines start at 1. A trailing newline adds no extra line. Internal separators are retained, with the final line separator omitted. An empty file returns a zero-line result. `truncated` identifies partial file coverage and `clipped` indicates the character limit. A clipped single line cannot be continued by character offset.

## Rebuild and test

The source ZIP contains the complete project. Node built-ins rebuild the standalone file from web sources, the shared ZIP reader, local strings, embedded sample, license and icon. No package installation is needed for building or running the Node tests. Browser checks require a separately available Playwright module and the specified desktop browser.

~~~sh
node build.cjs
node --test tests/core.cjs
node --test tests/adapter.cjs
node tests/browser.cjs "/absolute/path/to/LXArchiveCorbel.html" msedge
node tests/browser.cjs "/absolute/path/to/LXArchiveCorbel.html" chrome
~~~

Version 0.1.1 is the initial release. Keep an older folder when replacing files to allow rollback. Remove the local client entry to disconnect. No installer or background service is involved.
