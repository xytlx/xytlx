# LXMoveRaintree 0.1.1 · Node adapter

Compare small text snapshots using Node.js 20 or later. No package installation, Git, filesystem scan or network service is needed. Keep all the extracted files together. Run commands in the directory containing main.cjs.

## Try it in PowerShell

```powershell
node main.cjs --help
Get-Content -Raw -Encoding utf8 example.json | node main.cjs compare
node main.cjs --lang zh-CN --help
```

In a POSIX shell use `node main.cjs compare < example.json`. To use other data, make a separate UTF-8 JSON file with the same keys. For non-ASCII pipelines use a UTF-8 shell such as PowerShell 7. CLI mode reads one JSON object from standard input and returns a JSON report. Invalid input yields a short message on standard error and exit code 1.

## Connect manually

1. In a trusted MCP client, add a local stdio server. Use command `node` (or its absolute path) and the absolute path to the extracted main.cjs as the first argument. A terminal running `node main.cjs` with no arguments waits for protocol messages. Exit by closing stdin.
2. For clients that accept this configuration shape, replace the placeholder before saving. Use forward slashes or escaped backslashes. Other clients may use different settings. There is no automatic setup.

```json
{
  "mcpServers": {
    "LXMoveRaintree": {
      "command": "node",
      "args": ["<absolute-path-to-extracted-adapter>/main.cjs", "--lang", "en"]
    }
  }
}
```

3. Reopen the connection, discover `pair_snapshots` and submit inline text only. The client handles initialize with version 2025-11-25, notifications/initialized, then tools/list and tools/call. With a connected client the following example is a single request after initialization.

```json
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"pair_snapshots","arguments":{"old":[{"path":"old.txt","text":"sky\nblue"}],"new":[{"path":"notes.txt","text":"sky\ngreen"}],"decisions":[{"from":"old.txt","to":"notes.txt","action":"accept"}]}}}
```

The first pair is a move from old.txt to notes.txt. Line 2 loses blue and gains green. Both unpaired arrays are empty. Use `decisions: []` on the first pass and choose a threshold as needed. Only send accept after confirming the association. This example deliberately accepts a weak match. Use reject to exclude one edge. Resend both snapshots and all decisions every time. A tool result exposes structuredContent and the same JSON as text. Check isError and JSON-RPC errors before trusting a response.

## Boundaries

- The two arrays contain unique, case-sensitive relative paths with / separators and text. No drives, traversal, controls or absolute paths. Up to 240 UTF-16 units per path, 24,000 per file, 300 lines per file and 160,000 text units per side, at most 60 files per side. No NUL, broken Unicode or binary inputs. Limit each line of MCP input or entire CLI input to 2 MiB. Use UTF-8, one JSON-RPC object per line with escaped text newlines.
- The default threshold is 65, range 1–100. Same paths are reserved first. Other pairs require an explicit accept, including exact copies. Decisions use from, to and action (accept or reject). Up to 3,600 unique decisions. Candidates and path hints are heuristic. Files remain untouched.
- Tool descriptions and errors default to English. Add `--lang zh-CN` for Simplified Chinese. Protocol identifiers, reports and input text keep their original form. No preference files are written.
- This process does not open submitted paths. Reports can contain source text. A connected client may send data to a model or keep history. Review its settings and treat returned text as untrusted.

## 简体中文

解压全部文件，使用 Node.js 20 或更高版本。在此目录运行 `node main.cjs --lang zh-CN --help` 查看帮助。在 PowerShell 7 中运行 `Get-Content -Raw -Encoding utf8 example.json | node main.cjs compare --lang zh-CN`。样例把 old.txt 配给 notes.txt，报告中第 2 行由 blue 改为 green。

接入助手时，新增本地 stdio 服务，命令填 node，参数依次填解压后的 main.cjs 绝对路径、--lang、zh-CN。配置结构依客户端而异。连接后调用 pair_snapshots，两次都传两边的路径和文本。先不传决定，再把核对过的 accept 或 reject 放入 decisions。每侧最多 60 个文件，每文件最多 300 行和 24,000 个 UTF-16 单元，每侧文本合计最多 160,000 个单元，单次输入不超过 2 MiB。程序不改文件、不联网。报告含改动原文，使用外部客户端前请检查其发送和保存策略。

MIT © 2026 xytlx. See LICENSE.
