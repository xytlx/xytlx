# LXSkillParterre

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Give each assistant a different set of instructions. Select Markdown skills locally, compare roles and export a separate JSON catalog for each one. An optional read-only MCP server exposes exactly one exported role.

[简体中文](README.zh-CN.md) · 0.1.1 · [MIT](LICENSE)

![Offline workspace with sample roles and skills](docs/preview.png)

## Use the offline editor

Double-click **LXSkillParterre.html** in a recent desktop Chrome or Edge with JavaScript enabled. No installation, account or network connection is needed. Try the labeled sample by changing a checkmark and opening **Compare roles**.

1. Choose **Import skills** and select one or more UTF-8 Markdown files. You can add files from different folders in successive imports. The first import replaces the sample. Later imports append disabled skills.
2. Use the pencil to name the current role or **Add role** for an empty one. Select a role, then check skills. Choose a title to inspect the plain text. IDs distinguish duplicate names. The bulk action affects only the filtered list.
3. Choose **Export role JSON** for each role. The browser saves a separate file such as `role-Reviewer.json` in its download location. The preview includes all enabled skills, even when search hides some. An empty selection produces an empty catalog.

The arrow beside Import opens a single JSON or starts fresh. Reopening restores only that role and its exported skills. The full library, other roles and unsaved choices are held in memory. Keep original files. Removing an entry here never deletes its source.

English is the initial and fallback language. **简体中文** changes the UI and built-in examples. Only the explicit language choice is stored locally when the browser allows it. User data, IDs and schema keys do not change. Private browsing or moving the HTML can reset this preference.

## Connect a local assistant

For manual integration, unpack **LXSkillParterre-Adapter.zip** and use Node.js 20+ with no extra packages. Test from the unpacked directory with `node main.cjs --catalog sample.json --role Reviewer`. From the source root use `node adapter/main.cjs --catalog adapter/sample.json --role Reviewer`. A quiet process waiting for JSON lines is expected. Use `--help` for usage.

In a client that supports MCP stdio, add a server with these fields. Replace both paths with absolute local paths. Use forward slashes or escaped backslashes in Windows JSON. Client configuration formats vary.

```json
{
  "command": "node",
  "args": ["/path/main.cjs", "--catalog", "/path/sample.json", "--role", "Reviewer"]
}
```

For your own file, set the exact exported role, including case. **Connect to MCP** shows the corresponding arguments. Add `--lang zh-CN` for Chinese tool descriptions and messages. The default is English. The server takes a read-only snapshot at launch. Restart it to reload, and only attach the intended server to each assistant.

### Check the built-in adapter example

Send one UTF-8 JSON object per line. Wait for the initialization reply before the notification.

```jsonl
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"demo","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/list"}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"list_skills","arguments":{}}}
{"jsonrpc":"2.0","id":4,"method":"tools/call","params":{"name":"read_skill","arguments":{"id":"s1"}}}
```

The notification has no reply. Request 3 returns one item in the JSON string at `result.content[0].text`, with ID `s1`, name **Evidence review** and description **Check claims against supplied notes.** Request 4 also returns the body **Pair each claim with a supporting note. Mark gaps explicitly.** Unknown IDs fail. The server also answers `ping`.

## Boundaries and privacy

- The editor reads explicit file selections only. The adapter requires one ordinary local UTF-8 JSON file and the matching role. Use a local disk and a path without symbolic links, junctions or network shares. The adapter accepts no paths or role overrides in tool arguments. It writes no client settings or user files.
- Treat imported text as untrusted. Review the entire body for sensitive content and permission to share it. JSON is plain text. The tools do not execute instructions or resolve links. Clients may forward returned content to model providers. Other client skills, tools and local processes remain outside this scope. This is not a sandbox.
- Use up to 32 roles, 100 Markdown files, 256 KiB each, 4 MiB of combined skill text and 8 MiB per JSON. Request lines are limited to 64 KiB. Role names start with a letter or number and allow letters, numbers, spaces, periods, underscores and hyphens within 48 UTF-16 units.
- Optional frontmatter between two `---` lines supports top-level `name` and `description` with simple quoted, folded or literal values. Other metadata is ignored. Missing names use a heading or filename. Descriptions may be empty. A nonempty body is required. Full YAML, linked files, migration, live sync and integrity verification are outside scope.
- This first version uses catalog format 1. Keep the previous HTML, adapter and original files together when updating. To disconnect, stop the process and remove its entry from your client manually.

## Source and testing

Unpack **LXSkillParterre-Source.zip**. Run `node build.cjs` in the source root to reproduce the self-contained HTML using built-ins. Run `node --test tests/core.cjs tests/adapter.cjs` for the core and real stdio process. See [desktop tests and evidence](docs/testing.md) for the optional browser suite. [Rights and compatibility](RIGHTS.md).
