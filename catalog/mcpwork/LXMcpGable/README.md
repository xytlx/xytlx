# LXMcpGable 0.1.1

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Convert selected MCP server definitions between JSON and TOML while reviewing what changes, what stays out and which values need replacing. The converter runs offline in a single desktop browser tab.

[简体中文](README.zh-CN.md) · [Test evidence](docs/testing.md) · [License](LICENSE)

## Start here

Double-click **LXMcpGable.html** in a modern desktop browser with JavaScript enabled. The file is self-contained. The source template `index.html` needs a build. No installation, account, server or network access is required.

1. Try the synthetic example or choose **Paste config**, paste a sanitized definition and choose **Convert**. Ctrl+Enter or ⌘+Enter also submits. Input syntax determines the direction.
2. Select a server name to inspect both sides. Use switches to include servers. **+** makes a new project with a copy of the current selection. Switching projects only affects the generated snippet.
3. Open **Review** to inspect all conflicts, omissions, placeholders and selection hints, including those for excluded servers. Select a field to locate its server. **Edit source** reopens the original text. Changing the source resets all projects.
4. Return to the snippet and choose **Copy**. If clipboard writing fails, the snippet is selected for Ctrl+C or ⌘C. Replace placeholders locally, restore any required settings and check commands, URLs and permissions before manually merging. Back up the destination and check for existing names first.

![English sample workspace](docs/preview.png)

## Conversion boundaries

The JSON profile follows a subset of [Claude Code MCP settings](https://code.claude.com/docs/en/mcp). The TOML profile follows a subset of [Codex MCP settings](https://developers.openai.com/codex/mcp/) and its [configuration reference](https://developers.openai.com/codex/config-reference/). These profiles do not define a universal MCP file format.

| Meaning | JSON | TOML |
| --- | --- | --- |
| Container | `mcpServers` object | `[mcp_servers.name]` tables |
| Local stdio | `type` omitted or `stdio`, required `command` | `command` |
| Local arguments | `args` string array | `args` string array |
| Environment | `env` string map | `env` inline map or child table on input |
| Streamable HTTP | `type` = `http` or `streamable-http`, absolute HTTP(S) `url` | `url` implies HTTP |
| Static headers | `headers` string map | `http_headers` string map |

JSON output uses an explicit type. TOML output infers transport and quotes dotted names. Boolean `enabled` and `disabled` are interpreted as selection hints only, including as a convenience for nonstandard inputs. Excluded entries are absent. No setting is applied to any host.

- Duplicate keys and table definitions stop parsing with a location. Mixed transports, explicit `transport` keys, TOML `type`, invalid shapes and unsupported transports block individual servers. Invalid JSON with a URL but no type needs a manual correction.
- Unknown options, including `cwd`, timeouts, authorization helpers, OAuth, tool policies and environment references like `bearer_token_env_var`, have no automatic mapping. Inspect omissions carefully. Losing a restriction could broaden access. No OAuth, SSE, WebSocket, connectivity, launch or host repair is provided.
- Use strict JSON. Supported TOML input includes named tables with bare or quoted components, single-line strings, arrays, inline maps, comments, booleans and simple decimal numbers. Avoid dotted assignments, multiline strings, arrays of tables, date literals and other full TOML features. Formatting and comments do not round-trip. This reader checks its own subset only.
- Names accept ASCII letters, digits and `_ : @ / . -` without spaces. Environment keys use identifier syntax. Header names use ASCII letters, digits, hyphens and underscores. Header comparisons ignore case. Limits are 262,144 UTF-16 code units, 300 servers, 10,000 parsed values, 32 levels of value nesting and 16 table components.

## Privacy

Remove credentials **before** pasting. The source editor shows the supplied text. Every environment and static header value becomes `<REPLACE_ME>`, including harmless values. Suspicious command or argument values are replaced heuristically. Suspicious URLs, including those with user information, queries or fragments, become `https://replace.invalid/mcp`. False positives and misses are possible, especially for arbitrary positional arguments, names and URL paths. Treat copied data and clipboard history as sensitive.

The page never reads the clipboard, opens a URL, launches commands, inspects a configuration file or writes back changes. Only the explicit English or Simplified Chinese preference uses local storage. English is the default if the preference is missing, invalid or inaccessible. File URL storage support varies. Clearing the workspace or reloading drops the in-page work. The example reloads on startup.

## Build and verify

Use Node.js 20+ for a local build and the core suite. Both use built-in modules. Browser tests additionally require Playwright and the installed desktop browser channel, as described in [testing](docs/testing.md).

```sh
node build.cjs
node --test tests/core.cjs
node tests/browser.cjs "/absolute/path/to/LXMcpGable.html" msedge
```

The build regenerates the root HTML from `index.html`, `style.css`, `icon.svg`, `core.js` and `app.js`. Compare the release file and source ZIP against SHA256SUMS.txt. Version 0.1.1 introduces this converter. Retain a prior HTML file to switch versions. No configuration migration is performed.

MIT © 2026 xytlx. See [RIGHTS.md](RIGHTS.md).
