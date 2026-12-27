# LXNameLinen 0.1.0

Replace personal details in a draft locally. This standalone adapter contains the CLI and MCP stdio server. The review interface is distributed separately as LXNameLinen.html.

## CLI and MCP adapter

Use Node.js 20 or newer. No npm install is needed. Extract `LXNameLinen-Adapter.zip` and open a terminal in the folder containing `main.cjs`. In the source tree, enter `adapter` first.

**Command line.** Read UTF-8 on stdin. These PowerShell examples use fictional data. Avoid putting private data in shell history.

```powershell
node main.cjs --help
'Write to kai@example.test' | node main.cjs mask
'{"text":"Hi Kai, write to kai@example.test. Thanks, Kai.","terms":["Kai"]}' | node main.cjs mask --json
```

Plain mode writes only the transformed text. JSON mode accepts text and an optional array of exact terms. The counts are occurrences, so the two uses of Kai share one alias and count twice.

```json
{"text":"Hi [NAME_01], write to [EMAIL_01]. Thanks, [NAME_01].","counts":{"name":2,"email":1,"phone":0,"home":0}}
```

**Manual MCP setup.** Use a trusted local client that processes the draft *before* sending it to a model. Asking a remote assistant to call this tool after receiving the original is too late. A client or shell may log the input independently. Use the offline page for manual review.

1. Add a local stdio server named LXNameLinen in your client. Set the command to `node` or the full path to your Node executable.
2. Set the first argument to the absolute path of the extracted `main.cjs`. Optionally add two arguments, `--lang` and `zh-CN`, for Chinese descriptions. Omit the mask command. No account, working directory or server URL is needed.
3. Start it and find `mask_prompt`. From the source root the equivalent startup command is `node adapter/main.cjs`. To test independently, run `node main.cjs` in the adapter folder. It waits for one JSON message per line. Send the following lines in order, waiting for each request's response. The initialized notification has no response.

```jsonl
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"local-check","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/list"}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"mask_prompt","arguments":{"text":"Hi Kai, write to kai@example.test. Thanks, Kai.","terms":["Kai"]}}}
```

The final response's `result.structuredContent` matches the JSON example above. Its `content[0].text` carries the same serialized object. Protocol keys, placeholders and input content remain language independent. CLI and MCP use English by default and for invalid preferences, with an explicit language per launch and no settings file. No mapping, restoration or clipboard access is available through the adapter. Calls number aliases independently. Check types and limits after errors and retry in the same session. Remove the server entry to disconnect.

### Detection and limits

- Matches include typical ASCII email addresses, phone-like numbers with 7–15 digits, and home prefixes such as `/home/iris`, `/Users/iris` and Windows drive-letter user folders. Relative folders and filenames remain visible. Quote paths with spaces. Ambiguous boundaries, unusual formats, dates, identifiers and surrounding text may cause misses or false positives.
- Add names yourself. Exact, case-sensitive phrases may also match inside words. Intersecting spans are merged. Existing placeholder strings are skipped. Repeated identical matched strings reuse an alias. This is a review aid. It does not detect secrets or passwords, guarantee anonymity, recall previously shared text, or intercept hidden fields added by a service.
- Up to 50,000 UTF-16 units per draft or reply, 100 single-line terms of up to 120 units each, 12,000 raw matches, 1,000 merged occurrences and 200,000 units after reply restoration. Adapter input is limited to 512 KiB per line or CLI request. Split larger inputs. Avoid splitting a private value across drafts. No NUL characters.
- The tool does not fetch URLs, open paths mentioned in a draft, send text, log payloads or configure clients. Unmatched text passes through unchanged, even if no matches are found. Check it before sharing.

## 简体中文

## 命令行和 MCP

需要 Node.js 20 或更高版本，无需安装 npm 包。解压 `LXNameLinen-Adapter.zip`，在包含 `main.cjs` 的目录中打开终端。使用源码时先进入 `adapter` 目录。

**命令行**从标准输入读取 UTF-8。以下 PowerShell 示例仅用虚构数据。切勿将私人内容直接写在会保留历史的命令中。

```powershell
node main.cjs --help --lang zh-CN
'Write to kai@example.test' | node main.cjs mask
'{"text":"Hi Kai, write to kai@example.test. Thanks, Kai.","terms":["Kai"]}' | node main.cjs mask --json
```

普通模式仅输出处理后的文字。JSON 模式接受 text 和可选的 terms，返回文字和按出现次数统计的结果。两处相同姓名使用相同代称。

```json
{"text":"Hi [NAME_01], write to [EMAIL_01]. Thanks, [NAME_01].","counts":{"name":2,"email":1,"phone":0,"home":0}}
```

**手动接入 MCP**。仅使用可信本机客户端，并确保原文在提交给模型之前就已处理。若先将原文发给模型，再让它调用工具，隐私信息已经离开本机。客户端和终端可能自行记录输入。建议日常使用离线网页。

1. 在客户端手动新增本地 stdio 服务，名称填 LXNameLinen。程序填 `node`，若客户端找不到它，填 Node 可执行文件的绝对路径。
2. 第一个参数填解压后 `main.cjs` 的完整绝对路径。需要中文提示时依次增加 `--lang`、`zh-CN` 两个参数。无工作目录要求。不要加 mask，不用配置网址或账号。
3. 启动后查找 `mask_prompt`。源码目录也可用 `node adapter/main.cjs` 启动。无参数时进程等待协议输入。独立验证可在适配器目录运行 `node main.cjs`，逐行发送以下消息，每条请求等上一条应答。初始化通知没有应答。

```jsonl
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"local-check","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/list"}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"mask_prompt","arguments":{"text":"Hi Kai, write to kai@example.test. Thanks, Kai.","terms":["Kai"]}}}
```

最后一条响应中 `result.structuredContent` 应与上方 JSON 输出一致。客户端可从 `content[0].text` 读取相同 JSON。协议字段、代称和用户文字不随语言切换。命令行和 MCP 每次启动显式指定语言，默认或无效值为英文，不写配置。适配器不提供还原、映射表或剪贴板操作。每次调用独立编号。输入错误请检查类型与长度，复用同一服务重试。停用时从客户端移除该条目即可。

### 识别和限制

- 识别常见 ASCII 邮箱、含 7 至 15 位数字的电话样式和常见主目录前缀，例如 `/home/iris`、`/Users/iris` 和 Windows 盘符下的用户目录。下级文件夹和文件名仍可能可见。含空格的路径建议加引号。格式特殊、边界不清、日期和编号可能导致漏判或误判。
- 姓名需手动添加，按区分大小写的文字片段匹配，可能命中长词的一部分。重叠范围合并，避开原文已有代称，相同原文复用同一代称。工具不检测令牌、密码或其他凭据，不能保证匿名，无法撤回已发送的文字或拦截服务商隐藏加入的字段。
- 每份草稿或答复最多 50,000 个 UTF-16 码元，最多 100 个单行词条，每条至多 120 个码元。最多 12,000 个初始匹配，合并后不超过 1,000 处，还原后最多 200,000 个码元。MCP 每行或 CLI 单次输入上限 512 KiB。过长时分段处理，避免从私人信息中间截断。不能有空字符。
- 工具不访问网址、不读取文本所提及的路径、不发送文字、不记录载荷、不自动配置客户端。没有命中的内容原样保留。分享前请通读全文。

Copyright 2026 xytlx. [MIT](LICENSE). Independent implementation of the public MCP stdio and tool interfaces. No endorsement or affiliation.
