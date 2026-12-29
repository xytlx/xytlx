# LXSpoolFeather

Keep a long tool result intact and retrieve just the lines you need. Search a local copy, jump to the middle of a run and save an exact excerpt. [简体中文](README.zh-CN.md)

**Version 0.1.0** · MIT · Desktop HTML and an optional, independent MCP stdio server.

![An example build log with six lines selected for export](docs/preview.png)

## Start with the reader

1. Double-click **LXSpoolFeather.html** in a current desktop browser. No server, install, account or internet connection is required. The marked **Sample** is a generated build log. Try searching for `retry`.
2. Choose **Paste output**, paste plain text, then choose **Open text**. Large pastes show a preview before opening. Confirm if replacing your own text. Cancel keeps the current output.
3. Enter a query, jump to a line, or click the right-hand map. Click a line number, then Shift-click another, or enter **From** and **To**. **Export .txt** saves those complete lines as UTF-8 through the browser's download controls. **Copy** writes the range to the clipboard when permitted.
4. **Clear** asks before discarding the current output. Reloading starts with the sample again. Save any excerpt you need before closing the tab.

**English** is the default even with a Chinese system locale. Select **简体中文** to change the interface without changing the source or selection. Only an explicit language choice is kept in local browser storage. The choice lasts for the session if storage is unavailable.

## Reading precisely

- Each input must be nonempty and within **4 MiB in UTF-8** and **200,000 lines**. Split larger inputs first. UTF-8 byte and line counts describe the text received. Editing, clipboard handling and browser controls can normalize line endings.
- Line numbers start at 1. LF, CRLF and CR belong to the preceding line. A final terminator adds no extra line. Ranges include both endpoints. The viewer renders up to 64 rows at once, splitting long lines into fragments of up to 240 UTF-16 units. Continued rows use the original line number for selection. **This page** includes complete lines even when they span pages.
- Search is case-sensitive and literal. Enter up to 128 UTF-16 units on one line. The first hit appears as you type. Enter and Shift+Enter step through non-overlapping hits. **Select match ±2 lines** includes adjacent lines even across page boundaries. Search columns count UTF-16 units from 1.
- Use **Ctrl/⌘ + F** to search, **Alt + /** to find an action, Enter to focus it and Esc to return. The map samples line lengths with a display cap of 80 UTF-16 units. Blue locates the current page and green marks the range. Use line numbers for exact positions.

## Optional MCP server

Extract **LXSpoolFeather-Adapter.zip** to an empty directory. Keep the four files together. In a client supporting MCP 2025-11-25, add a local stdio server with command `node` (Node.js 22+) and one argument, the absolute path to `main.cjs`. Add `--lang=zh-CN` as a second argument for Simplified Chinese. Start the connection from the client. No npm install is needed.

Use `spoolfeather_store` to supply text. Keep its handle, locate a match with `spoolfeather_search`, retrieve lines with `spoolfeather_read`, then call `spoolfeather_release` when finished. Read in chunks using `nextOffset` until complete. [Configuration, example calls, limits and continuation rules](adapter/README.md).

The server holds at most eight inputs totaling 8 MiB of text in one process. The JSON frame cap is 8 MiB including escapes. Handles expire on release or process exit. Indexes and runtime buffers need additional memory.

## Privacy and limits

The page and server use independent memory. Both accept only text you supply. Neither intercepts other tools, reads arbitrary paths, executes output, makes network requests or recovers text that has already been dropped. Browser downloads and clipboard copies remain outside the reader. Clearing releases application references without guaranteeing secure deletion. Your MCP client may record or forward messages, so remove secrets and treat tool output as untrusted data.

## Source and verification

**LXSpoolFeather-Source.zip** contains the source, reader, adapter and tests. **SHA256SUMS.txt** lists the three download hashes. Extract the source, then run from its root with Node.js 22+.

```sh
node build.cjs
node --test tests/core.cjs
node --test tests/adapter.cjs
```

[Browser tests and manual walkthrough](docs/testing.md) · [Rights](RIGHTS.md) · [License](LICENSE)

For an upgrade, export anything needed first and keep the previous files in their own directory. Reopen those files to roll back. There is no output database to migrate.
