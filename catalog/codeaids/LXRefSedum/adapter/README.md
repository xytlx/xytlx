# LXRefSedum 0.1.0 · Local adapter

Expand YAML and trace inherited fields. MIT © 2026 xytlx. Keep main.cjs, core.cjs and LICENSE together. Only send content you can share with your client.

## Terminal and assistant setup

Use **Node.js 20+** for these two modes only. Extract all of `LXRefSedum-Adapter.zip` into one folder. Open a terminal there. In the source tree use the `adapter` folder. No install step, packages or listener ports are needed.

```sh
node main.cjs --help
node main.cjs --lang zh-CN --help
```

For CLI use, pipe UTF-8 text to `node main.cjs --expand` for YAML or `node main.cjs --json` for the full result. Both consume stdin through EOF. Errors go to stderr with a nonzero exit code. Use UTF-8 pipes and redirection. A reproducible PowerShell example is below.

```powershell
@"
base: &b
  port: 443
web:
  <<: *b
"@ | node main.cjs --expand
```

For MCP, create a local **stdio** server in your client. Enter `node` as the command and the absolute path to the extracted `main.cjs` as the first argument. From the source root the equivalent command is `node adapter/main.cjs`. The service waits silently for protocol messages. Add `--lang zh-CN` to localize help, tool descriptions and errors. English is the default and fallback. Parameters and returned data stay unchanged. Preferences come from startup arguments, with no settings files written.

For clients using the following configuration format, replace the example path with yours. Use forward slashes on Windows. Save, reconnect and look for `expand_yaml`. Provide the YAML text itself. The service never opens a path from a request.

```json
{
  "mcpServers": {
    "refsedum": {
      "command": "node",
      "args": ["/absolute/path/to/main.cjs", "--lang", "en"]
    }
  }
}
```

For a manual protocol check, run `node main.cjs` and send these lines, waiting for the initialization response before the notification. End the session with EOF or Ctrl+C. Stdio uses MCP 2025-11-25, one UTF-8 JSON-RPC message per line, at most 512 KiB per input frame.

```jsonl
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"example","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/list"}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"expand_yaml","arguments":{"yaml":"base: &b\n  port: 443\nweb:\n  <<: *b"}}}
```

Request 3 returns `structuredContent.yaml` containing the following text. The last row has path `/web/port`, source line 2, output line 4 and a merge on line 4 using anchor `b` defined on line 1.

```yaml
base:
  port: 443
web:
  port: 443
```

`content[0].text` contains the same result as JSON. A YAML error returns `isError: true` and JSON with `line`, `code` and `message` in the text block. Protocol and argument errors use JSON-RPC errors. The next valid message can run in the same session.

## Reading the result

`yaml` is a fresh document. `rows` records one entry per output line. `path` uses JSON Pointer escaping and zero-based list indices. `sourceLine` and `outputLine` are one-based. `value` is the rendered scalar token including any quotes, or JSON null for a block header. The string `null` represents a YAML null token. `via` runs from the use site toward the definition. Each hop records its kind, anchor, anchorLine and reference line. `shadowed` contains competing rows. If a whole subtree lost, its descendants appear on the winning parent row. `stats` counts anchors, aliases, merges, inherited rows and rows with masked values.

- Use a single block map or sequence starting at column one. Use spaces, nonempty string keys up to 256 UTF-16 units and one-line values. Compact list mappings and indentless list values work. Empty `{}` and `[]` are allowed. Only the merge list supports nonempty flow notation.
- Anchor names use 1–80 ASCII letters, digits, dots, underscores or hyphens. Use unique keys and names. Aliases must point backward. Merge a map alias or a block or inline list of map aliases. In `<<: [*a, *b]`, a wins over b. Local fields always win. Replacement is shallow. Quoted `"<<"` is a literal key.
- Double quotes use JSON escapes. Double apostrophes inside single quotes represent one apostrophe. Quoted strings remain strings. Plain true, false, null (lowercase, initial capital or uppercase), ~, empty values and decimal numbers receive core scalar treatment. Numeric spelling, including 0o octal and 0x hexadecimal, is retained. Other accepted plain text, including yes and dates, becomes quoted text. Quote IDs, dates and ambiguous numbers in the input. Check numeric resolution in your target reader.
- Comments, anchor names and formatting disappear from the expanded text. Source fields defining anchors remain. No custom tags, directives, multi-document streams, general flow syntax, multiline scalars, cycles, duplicate anchors or forward references. Unsupported forms can require rewriting. This subset does not validate a deployment template or change a target service.
- UTF-8 input and expanded text each have a 64 KiB limit. Further ceilings include 2,048 input tokens and output rows, 32 levels or reference hops, 16,000 work units and a 1,000,000-unit serialized trace budget, including masked branches. Split large inputs. A compact mapping in a list uses two tokens.
- No network, configuration writes, file lookups from input or external runtime libraries. A connected client can transmit data under its own policy. Expanded files and traces may contain secrets, even discarded ones. Review them before sharing.

## 简体中文

保留同目录的 main.cjs、core.cjs 和 LICENSE。只传入允许与客户端共享的内容。

## 命令行与助手

日常双击网页无需 Node.js。命令行和助手需要 **Node.js 20 或更高版本**。完整解压 `LXRefSedum-Adapter.zip`，在解压目录打开终端。使用源码时先进入 `adapter`。无需安装依赖。

```sh
node main.cjs --help
node main.cjs --lang zh-CN --help
```

命令行从标准输入读 UTF-8 文本直到结束。`--expand` 输出 YAML，改用 `--json` 会一并返回来源表和统计。失败时错误写入标准错误流并返回非零状态。请确认终端管道和重定向使用 UTF-8。在 PowerShell 里可粘贴下面的例子。

```powershell
@"
base: &b
  port: 443
web:
  <<: *b
"@ | node main.cjs --expand
```

要让助手调用，在兼容客户端新增本地 **stdio** 服务。命令填 `node`，第一个参数填解压后的 `main.cjs` 绝对路径。在源码根目录也可用 `node adapter/main.cjs` 启动。服务会安静地等待协议消息。加上 `--lang zh-CN` 可切换工具说明、帮助和错误提示，默认或无效值均为英文。界面语言偏好与启动参数彼此独立，命令行和服务不写设置文件，参数名、配置内容及结果字段不翻译。

若客户端支持这样的配置格式，把示例路径换成实际路径，Windows 可使用正斜杠。保存、重新连接，确认能看到 `expand_yaml`，再传入 YAML 文本。工具不按请求读取文件路径。

```json
{
  "mcpServers": {
    "refsedum": {
      "command": "node",
      "args": ["/absolute/path/to/main.cjs", "--lang", "zh-CN"]
    }
  }
}
```

手动验收可运行 `node main.cjs`，逐行发送以下消息。等初始化响应后再发第二行，结束时发送文件结束符或按 Ctrl+C。使用 MCP 2025-11-25，每行一个 UTF-8 JSON-RPC 消息，单个输入帧不超过 512 KiB。

```jsonl
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"example","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/list"}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"expand_yaml","arguments":{"yaml":"base: &b\n  port: 443\nweb:\n  <<: *b"}}}
```

第 3 号请求返回的 `structuredContent.yaml` 如下。末行路径是 `/web/port`，来自原文第 2 行。第 4 行通过合并引用第 1 行的锚点 `b`，展开结果的行号为 4。

```yaml
base:
  port: 443
web:
  port: 443
```

`content[0].text` 也提供同一结果的 JSON 文本。文档错误返回 `isError: true`，文本块中的 JSON 有 `line`、`code`、`message`。协议或参数不合法时返回 JSON-RPC 错误，后续有效消息可继续处理。

## 来源表和支持范围

`yaml` 为展开稿。`rows` 每行一条，`path` 使用 JSON Pointer 转义，列表下标从 0 起。`sourceLine` 与 `outputLine` 从 1 起。`value` 是带必要引号的标量文本，块标题记为 JSON 空值，YAML 空值则记作文本 `null`。`via` 从使用位置向定义回溯，每一步给出类型、锚点、定义行和引用行。`shadowed` 保留被遮盖的其他值，整块被替换时，被丢弃的子项挂在获胜的父字段上。`stats` 统计锚点、别名、合并、继承行和有覆盖的行。

- 从第一列开始的一个块式映射或序列，空格缩进，键为非空字符串且不超过 256 个 UTF-16 单元。支持列表项紧跟映射、映射下同级缩进的列表、单行标量和空集合 `{}`、`[]`。非空流式写法仅支持合并别名列表。
- 锚点名为 1–80 个英文字母、数字、点、下划线或连字符。名称和同一映射里的键均不可重复。别名只可引用上方定义。合并接受映射别名以及块式或行内的映射别名列表。`<<: [*a, *b]` 中 a 优先，本地显式值始终优先。只做浅合并，嵌套值按整项替换。加引号的 `"<<"` 是普通键。
- 双引号使用 JSON 转义，单引号内用两个单引号表示一个。引号内的字符串保留类型。普通 true、false、null 支持全小写、首字母大写或全大写。~ 和空值表示空。十进制数、0o 八进制和 0x 十六进制保留写法。其余允许的普通文本（含 yes 和日期）输出为带引号的字符串。编号、日期或易混淆的数字请在原文中加引号，并在目标程序中核对数字解释。
- 展开稿去除注释、锚点符号和原排版，保留定义锚点的原字段。不支持标签、指令、多文档、一般流式语法、多行标量、循环或向前引用。工具不验证部署模板，也不改变目标平台能力。
- UTF-8 原文和展开稿各最多 64 KiB，输入最多 2,048 个语法项，输出最多 2,048 行，嵌套与引用链各最多 32 层。列表项紧跟映射时计两个语法项。还限制 16,000 个工作单元和 1,000,000 个追踪计量单元，包含被遮盖分支。超限时请拆分。
- 工具不联网、不改配置、不依据输入访问文件路径，无外部运行库依赖。助手客户端可能按自身策略外发内容。展开稿和来源表可能包含敏感值，包括未采用的值，分享前请检查。
