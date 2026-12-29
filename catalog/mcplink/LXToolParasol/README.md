# LXToolParasol 0.1.1

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Compare MCP tool visibility across tasks and copy just the Codex settings that need to change. Try the local sample without connecting a server.

[简体中文](README.zh-CN.md) · [Testing](docs/testing.md) · [Rights](RIGHTS.md)

![Sample workspace showing nine tools and three modes](docs/preview.png)

## Start offline

Double-click **LXToolParasol.html** in a current desktop browser. No setup, account or network connection is needed. English is the initial language. Select **简体中文** or **English** to switch without losing work.

1. Try a switch in the sample. For your own server, choose **New roster**. Enter one existing server ID, tool names separated by lines or commas and only its current switch fields. Do not paste a full configuration.
2. Choose **Add mode** to copy a task or start from the original settings. Edit a switch to select its column. Up to four modes share a roster. The **Current** column always shows the original input.
3. Set **Compare from** to the task already applied, or **Current** for the original input. **Changes only** filters visibility differences. Check **View settings** for changes that leave visibility unchanged. A disabled server keeps the filters for later.
4. Confirm the starting settings still match, review the change list, tick **I reviewed these changes** and choose **Copy changes**. If the clipboard is unavailable, use Ctrl+C or ⌘C on the selected text. Back up your existing settings. Replace or add each changed key once inside the corresponding existing table. Preserve all other keys. Never append a duplicate header or overwrite the entire file.
5. **Save modes** downloads a version 1 JSON workspace. Verify the download before closing. **Open** restores the roster, original switches, modes and selected column. Choose the comparison baseline again after reopening. Approval is never saved. To undo a manual edit, restore your backed-up switch lines.

## Accepted input

For the sample server `notes` with tools `read` and `edit`, these optional fields hide `edit`.

```toml
[mcp_servers.notes]
enabled = true
enabled_tools = ["read", "edit"]
disabled_tools = ["edit"]
```

Use a matching optional bare header, one assignment per line, lowercase booleans, and single-line arrays of double-quoted names. Blank lines and `#` comments are allowed. The field box accepts up to 65,536 characters. Other sections, connection keys, duplicates, single quotes, escapes, multiline lists and trailing commas are rejected. A workspace must be an exported UTF-8 JSON file of at most 256 KiB.

The server defaults to on. Omitted `enabled_tools` admits all tools by default, including future tools. An explicit empty list admits none. `disabled_tools` takes precedence over allowed names. Turning off the server hides all tools. Existing allow lists remain restrictive when edited. With no allow list, switches update the deny list. Unknown filter entries are flagged and preserved. See the [Codex MCP reference](https://developers.openai.com/codex/mcp/).

The app models one supplied server table only. It cannot test real availability, permissions, plugin policies, configuration layers, connections or authentication. Inputs stay in memory until you explicitly download or copy them. The browser can store an explicitly chosen language locally. Blocked storage affects preference persistence only. Do not put secrets into workspaces or the clipboard.

## Optional Node.js 20+ adapter

No dependencies. Run `node adapter/main.cjs` from source, or use the following commands from the extracted adapter folder. Tool commands take one JSON object from stdin through EOF. The CLI language flag localizes messages and tool descriptions. Identifiers and machine-readable output stay unchanged.

```sh
node main.cjs --help
node main.cjs --lang zh-CN --help
node main.cjs --example | node main.cjs plan_changes
```

### Connect a local assistant

Extract `LXToolParasol-Adapter.zip`. In a client that supports MCP stdio, add a local server manually. Use `node` as the command (or its full executable path) and the absolute path of the extracted `main.cjs` as one argument. Add `--lang` and `zh-CN` as two more arguments for Chinese. No shell, environment variables, credentials, port or package installation are required. Remove the entry to disconnect. An assistant may send its inputs to its own provider. Share only names and switches you intend to disclose.

The default command `node main.cjs` waits for one UTF-8 JSON-RPC object per line. Use protocol 2025-11-25. Send the following messages in order, waiting for the initialization response before the notification.

```jsonl
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"example","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/list"}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"plan_changes","arguments":{"server":"notes","tools":["read","edit"],"current":{},"edits":{"hide":["edit"]}}}}
```

Response 3 includes `visible` equal to `["read"]`, `changes.hidden` equal to `["edit"]` and `snippet` equal to `disabled_tools = ["edit"]` in `result.structuredContent`. The same result is encoded under `content[0].text`. For a preview without edits, call `preview_policy` with the same arguments minus `edits`. It returns an empty snippet.

`current` is optional. For `plan_changes` supply an `edits` object with optional `enabled` (boolean), `show` and `hide` (disjoint arrays of roster names). The server gate overrides per-tool edits. `eligible` shows the filter result before that gate. `before`, `issues` and `changed` report the baseline, warnings and affected keys. Treat every snippet as a proposal for manual review.

Use 1–128 distinct raw tool names per roster. Filter lists can be empty and hold up to 128 distinct names each. Names use ASCII letters, digits, `_`, `-` and dots (1–128 characters, never dots alone). A server ID uses the same alphabet without dots (1–64 characters). All matching is case sensitive. No paths, wildcards, transport details or credentials. Each protocol line and each CLI input must fit in 256 KiB with at most 16 JSON nesting levels.

## Build and verify

Extract `LXToolParasol-Source.zip`, open the versioned folder and run `node build.cjs` to rebuild the HTML using built-in Node modules. Run `node --test tests/core.cjs tests/adapter.cjs`. See [browser tests](docs/testing.md) for development-only prerequisites. Compare downloaded files with `SHA256SUMS.txt` before use. This is the first release. Keep your workspace files when replacing the HTML.

MIT · Copyright 2026 xytlx
