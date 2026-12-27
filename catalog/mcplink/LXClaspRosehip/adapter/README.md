# LXClaspRosehip adapter 0.1.0

Check a formatting form or explicitly ask for a decision over MCP. This directory contains both a server and a local terminal client.

### Try a real exchange

Open a terminal in the extracted adapter folder with Node.js 20 or later on PATH. In the source archive, first change into `adapter`. No package installation is needed.

1. Run `node client.cjs`. This terminal client starts the bundled server as a separate process. Press Enter for the sample, or paste the following single line.
2. Type `fill`. For the one-field example, enter `Olive`. Review the answer and type `accept` to submit. To try the sample in English, enter `Cards`, `Rose`, `2` and `true` on separate lines. Press Enter to skip an optional field.
3. Run the command again and type `decline` or `cancel` instead of `fill`. Check the final line. The client allows five minutes. Invalid input or a timeout ends the session. Run again to retry.

```json
{"mode":"form","message":"Pick a color","requestedSchema":{"type":"object","properties":{"color":{"type":"string","title":"Color","maxLength":12}},"required":["color"]}}
```

The example returns `{"action":"accept","content":{"color":"Olive"}}`. The other paths return `{"action":"decline"}` or `{"action":"cancel"}` only. No action is taken on the preference.

### Connect a desktop assistant manually

In a client with local stdio support, add a server named `LXClaspRosehip`. Use `node` as the command and the absolute path to the extracted `main.cjs` as a single argument. A typical configuration looks like this. Replace the example path and follow your client's configuration format.

```json
{"mcpServers":{"LXClaspRosehip":{"command":"node","args":["/path/to/adapter/main.cjs"]}}}
```

Restart the connection. Inspect `tools/list`, then call `check_form` with the object above or the `params` of an exported request. Expect `formSupported` and the checked `params` in `structuredContent`. To ask, explicitly invoke `ask_form` with the same arguments. Review the host's prompt before replying. An unsupported client can use the offline editor or `client.cjs`.

The server uses [MCP form elicitation](https://modelcontextprotocol.io/specification/2025-11-25/client/elicitation) over [stdio](https://modelcontextprotocol.io/specification/2025-11-25/basic/transports). Send UTF-8 JSON-RPC, one message per line. Initialize using `2025-11-25`, `clientInfo` and `capabilities.elicitation.form: {}`, then send `notifications/initialized`. An empty `elicitation` object also enables form mode. A missing capability or URL-only support cannot trigger a form. Reply to the nested `elicitation/create` using its exact ID. The parent call completes only after validation or failure. A transport abort via `notifications/cancelled` stops the pending call and cancels the nested request. A user choosing `cancel` returns a regular tool result. Unknown and late response IDs are ignored.

### CLI

Run these commands in the adapter directory. The commands use standard input and output. To check a saved form in PowerShell 7, use `Get-Content -Raw -Encoding utf8 ./form-request.json | node main.cjs check` with UTF-8 output encoding. The result is a single line you can paste into `client.cjs`.

```text
node main.cjs --help
node main.cjs --lang zh-CN --help
node main.cjs sample | node main.cjs check
node main.cjs words
node main.cjs reply
```

`reply` validates an explicit decision. Supply `{"request":...,"result":...}` using the request object and the reply's inner result, then end stdin. `check` and `reply` never contact a host. Running `node main.cjs` with no command starts the server and waits silently. Add `--lang zh-CN` for Chinese prompts or descriptions. Invalid language preferences fall back to English. CLI options apply to that invocation only.

### Limits and privacy

- Flat objects with 1–8 fields. Keys use English glossary words, letters and underscores up to 32 characters. Labels allow 40 characters and messages 96. Use formatting words only, including for free text (1–48 characters). A single-choice enum has 2–8 distinct items of at most 24 characters. Numbers range from −1000 to 1000. Boolean values are `true` or `false`. Omit optional answers to leave them unset.
- No URLs, nested forms, multi-select arrays, defaults, regular expressions or embedded apps. The vocabulary limits use to presentation preferences. It cannot detect every misuse. Never enter real names, addresses, passwords, tokens, links, payment information or private content.
- The server accepts up to 64 KiB per frame, eight pending requests and 60 seconds per response. Set `--timeout-ms` to an integer from 100 to 300000. A timeout or client error returns a tool error without approving or echoing a payload.
- No network access, credentials, history files or automatic configuration. The terminal client starts only its companion Node script. A separate host can log or transmit inputs and responses according to its own policies. Use synthetic data only.

### 简体中文

在本目录用 Node.js 20 或更高版本运行 `node client.cjs --lang zh-CN`。回车试用示例，输入 `fill` 后逐行填写“卡片”“玫瑰红”“2”“true”，复核后输入 `accept`。也可直接输入 `decline` 或 `cancel`。只用非敏感的排版词汇。不要输入身份、地址、密码、令牌、链接或付款资料。

在支持 stdio 的助手中配置命令 `node`，参数依次为本目录下 main.cjs 的绝对路径、`--lang`、`zh-CN`。将请求的 params 传给 `check_form`，确认支持后明确调用 `ask_form`。客户端负责显示表单，可能记录数据。服务不联网、不保存答案、不改助手配置。可用 `node main.cjs --lang zh-CN --help` 查看命令。
