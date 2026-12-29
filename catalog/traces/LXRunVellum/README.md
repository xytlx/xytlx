# LXRunVellum 0.1.1

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Find an earlier decision across selected Codex and compatible Claude Code JSONL exports. Filter by repository and full working directory, jump to the text around a compaction, then save the turns you need as Markdown.

[简体中文](README.zh-CN.md) · [Test evidence](docs/testing.md) · [Rights](RIGHTS.md)

![Sample session archive and transcript](docs/preview.png)

## Start offline

Double-click **LXRunVellum.html** in a modern desktop browser with JavaScript, local file support, Web Crypto and downloads enabled. No installation, account, server or network access is needed. The first screen contains eight fictional sessions. Search for **harbor** to try it.

1. Click **Import JSONL** and select one or more UTF-8 files. Check the report for skipped lines. The first successful import replaces the sample. Later imports add records.
2. Choose a repository or filter a path, then click a project. The two sample folders named tide-atlas remain separate. Use **No directory** to inspect unassigned records.
3. Press **Ctrl+K** or **⌘+K** for a case-insensitive, literal message search within the filters. Open a match for context. The diamond marks a session with a compaction. **Jump to compaction** cycles through its markers. **Before** and **After** go to neighboring records.
4. Open the information icon for session and branch details. Click a message time for the source filename, short file fingerprint, line number and recorded time. Where multiple identified replies share a parent, use the reply button to cycle through them.
5. Toggle bookmarks or select a session. **Review excerpt** lets you inspect and remove selections, including those outside the current filter. **Download Markdown** saves LXRunVellum.md through your browser.

Use the reset arrow to clear filters. Use the trash button to clear the archive or to start over with a corrected export. Reloading or closing the tab also discards the import and selection. The original files are never changed. To upgrade or roll back, open the chosen version and select the original files again.

## Privacy and scope

Only the files you select are read. There is no folder scan, background collection, sync, API connection or transcript database. The only stored preference is an explicit language choice. English is the default, including when storage is unavailable or invalid. Switching to Simplified Chinese leaves the file content intact.

The reader treats messages as text. It does not run commands or load links, images, tools, attachments or reasoning blocks. Markdown contains the selected text in fenced blocks in selection order, plus provider, temporary session number, role and time. Paths and raw IDs are omitted from the generated labels. **Review the text itself before sharing.** It can still contain sensitive information. Downloaded files remain on disk.

## Input and limits

- One JSON object per line. Recognized Codex records include session_meta, turn_context, message response items, user_message and agent_message events, compacted and context_compacted. Claude-style inputs support user and assistant text, system compact_boundary, summary and isCompactSummary. Unsupported event types are ignored. Formats vary by producer and version.
- Working directories are compared as recorded. A repository label comes from recorded metadata or the folder name. No repository root is inferred from disk. Session grouping uses provider, session ID and directory. A missing session ID falls back to a file-derived identifier. A unique directory in the same Claude session may supply missing context. Explicit paths take precedence.
- Times are shown in UTC, with undated messages last and file order breaking ties. Prefer timestamps with an explicit zone. An unzoned time follows browser date parsing. The timeline shows retained messages, including branches, in time order. A common parent is evidence of sibling records, not a reconstruction of the full conversation tree.
- Identical files are recognized by content. Within a file the two Codex channels are paired by text, role, session, path and occurrence, with compactions paired by occurrence. Across overlapping exports the reader coalesces matching turns by identity, time, role, text, branch, parent and occurrence. Incomplete metadata can make distinct events indistinguishable. Clear the archive before substituting an edited export.
- Limits are 100 files, 64 MiB per file, 128 MiB combined and 50,000 extracted records. Over-limit files are rejected. Corrupt UTF-8 or JSON, lines above 1 MiB and identity or path fields above 4,096 UTF-16 code units are reported and skipped. Split larger files on line boundaries and preserve session metadata. Large imports can be cancelled before they are added.
- Only existing text can be read. Deleted turns cannot be reconstructed. A compaction summary may be all that survives.

## Build and verify

Node.js 22 or newer is recommended for development. From the source root, run the following commands.

```sh
node build.cjs
node --test tests/core.cjs
```

The build uses only Node built-ins and writes the same self-contained HTML to the project root. Browser tests additionally require Playwright on the Node module path and an installed desktop browser. See [testing](docs/testing.md) for details.

[MIT License](LICENSE) · Copyright 2026 xytlx
