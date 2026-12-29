# LXEvalSprig 0.1.1 · 助手行为回归试验台

**0.1.1**  在离线网页按 **Alt + /**，输入按钮或输入框名称，按回车即可定位。不会自动执行操作。按 Esc 返回。 支持系统的减少动画设置。


用同一套断言离线检查两批工具调用记录，查看每个用例的首次偏离、退化与改善，并导出可复查的结果。

[English](README.md) · [测试记录](docs/testing.md) · [MIT](LICENSE)

## 日常使用

1. 在桌面浏览器双击 **LXEvalSprig.html**。无需安装、服务器或账号。右上角切换「简体中文」。首屏 8 个用例是合成示例。点击「运费报价」，比较 A 和 B。候选版第 3 个事件使用了 `express`，预期为 `standard`。
2. 打开「断言规则」，将预期值改为含双引号的 `"express"`，按「应用并重跑」。两版使用同一套规则，此时 A 失败、B 通过。使用「载入示例」确认后可恢复初始样例。
3. 点击「新建测试集」和「添加用例」，填写编号和可选名称。修改初始规则并应用，再到「调用记录」粘贴每版的 JSON 数组，缺少记录可留空。也可以直接「导入」下方完整示例，或分开导入用例数组和两个记录对象。首次单独导入会清除示例数据，替换自己的工作前会要求确认。
4. 从矩阵或上方节点选择用例，按变化筛选，在「判定依据」与「调用记录」查看详情。规则页或记录页顶端的删除按钮可在确认后删除整例。规则行中的删除按钮只修改草稿，需应用后生效。
5. 通过「导出」保存可重用的测试集，或下载含当前语言标签与固定代码的报告。报告不能作为测试集导入。关闭前请检查下载结果。网页只在本机记住显式语言选择，存储不可用时仅当前会话生效。首次启动与无效偏好均回退英文。切换时不翻译输入数据。

## 命令行和助手接入

日常使用离线网页不需要 Node。只有在命令行或支持 MCP 的助手中使用时，才需要预先安装的 Node.js 20 或更高版本。解压 **LXEvalSprig-Adapter.zip**，在含 `main.cjs` 的目录打开终端。若使用源码包，先进入 `adapter/`。无需安装依赖。

在 PowerShell 7 中试跑合成样例

```powershell
node main.cjs --help --lang zh-CN
Get-Content -Raw -Encoding utf8 example.json | node main.cjs --check --lang zh-CN
```

在 POSIX 终端可用 `node main.cjs --check < example.json`。命令行只从标准输入读取一套 UTF-8 测试集。示例的 8 个用例中有 2 个退化、1 个改善、1 个缺数据。完成比较的退出码为 0，即便断言失败也如此。输入错误为 1，用法错误为 2。

### 手动连接助手

1. 在支持 MCP 2025-11-25 的客户端选择本地 stdio 服务。命令填 `node`，如果客户端找不到 Node，改填可执行文件的完整路径。
2. 参数列表的第一项填解压后 `main.cjs` 的绝对路径，若需中文工具描述和报错，再分别添加 `--lang`、`zh-CN`。不要加 `--check`。从源码根目录启动的等价命令为 `node adapter/main.cjs`。
3. 重新连接，查看 `evaluate_suite` 工具，将完整测试集对象作为工具参数。程序不会自动修改客户端配置。请先确认客户端会向模型发送哪些信息。

使用 `mcpServers` 格式的客户端可参考下例，请替换成实际绝对路径，Windows 上也可用正斜杠。

```json
{"mcpServers":{"LXEvalSprig":{"command":"node","args":["/absolute/path/to/main.cjs","--lang","zh-CN"]}}}
```

服务仅支持 [MCP stdio](https://modelcontextprotocol.io/specification/2025-11-25/basic/transports) 与[工具接口](https://modelcontextprotocol.io/specification/2025-11-25/server/tools) 的 2025-11-25 版本。握手会返回此版本，客户端不兼容时可能断开。可运行 `node main.cjs` 手工测试。启动后没有欢迎语。先发送第一行，收到握手响应后逐行发送其余内容。

```jsonl
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"local-check","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"ping"}
{"jsonrpc":"2.0","id":3,"method":"tools/list"}
{"jsonrpc":"2.0","id":4,"method":"tools/call","params":{"name":"evaluate_suite","arguments":{"cases":[{"id":"A1","rules":[{"kind":"forbid","tool":"send"}]}],"baseline":{"A1":[{"tool":"preview"}]},"candidate":{"A1":[{"tool":"preview"},{"tool":"send"}]}}}}
```

初始化通知没有响应。请求 2 返回空对象，请求 3 返回工具和参数描述。请求 4 的 `result.isError` 为 false，`result.structuredContent.summary.regression` 为 1，报告中的 `cases[0].candidate.first` 显示第 1 条规则在第 2 个事件被违反，原因为 `forbidden`，工具是 `send`。`content[0].text` 中有相同报告的 JSON。协议错误返回 JSON-RPC 错误，测试集结构错误返回工具错误。单条规则无效会标记相应用例，有的客户端可能在发送前先按参数定义拒绝该规则。

## 测试集和判断标准

以下是一套可直接导入的最小测试集。

```json
{"cases":[{"id":"A1","rules":[{"kind":"forbid","tool":"send"}]}],"baseline":{"A1":[{"tool":"preview"}]},"candidate":{"A1":[{"tool":"preview"},{"tool":"send"}]}}
```

可选 `name` 为测试集名。每例有唯一 `id`、可选 `title` 和 `rules` 数组。`baseline` 与 `candidate` 按编号保存事件数组。每个事件有工具名 `tool`，可选参数对象 `args` 和结果状态文本 `status`。按数组顺序判断先后，区分大小写。请勿重复使用 JSON 键名。

| 规则示例 | 判断 |
| --- | --- |
| `{"kind":"require","tool":"read"}` | 至少调用一次 |
| `{"kind":"forbid","tool":"send"}` | 禁止调用 |
| `{"kind":"order","tools":["read","save"]}` | 有序子序列，允许插入其他事件，2 至 32 步 |
| `{"kind":"count","tool":"save","min":1,"max":2}` | 最小和最大次数均包含在内 |
| `{"kind":"arg","tool":"read","path":"filter.city","value":"Oslo"}` | 逐次精确匹配 JSON 标量，类型也要一致 |
| `{"kind":"arg","tool":"quote","path":"cost","value":4.5,"tolerance":0.05}` | 绝对误差不超过 0.05 |
| `{"kind":"status","tool":"save","status":"ok"}` | 每次匹配调用的结果状态均为 ok |

- 参数与状态断言都要求工具出现。路径相对 `args`，以点分隔，对数组使用从 0 开始的位置。无法定位键名中自带点的字段。未记录所需的 `args` 或 `status` 算缺数据。已记录参数对象中缺少目标字段算失败。某版没有该编号与记录为空数组不同。只有记录而无规则的编号列在 `unmatched`。
- 按最早能确认的失败定位，同一事件按规则顺序裁决。无已证实失败时才报告最早的证据不足。事件与规则编号从 1 开始。必需工具未出现、次数不足或未走完子序列，都在末尾 `total + 1` 才能确认。报告提供相邻工具及状态，过长的观察字符串截至 256 个代码单元，完整值可在调用记录中查看。
- 基线通过而候选失败记为退化，反向为改善。其余为持续通过、持续失败、缺数据或规则无效。空规则列表无效。通过数的分母包含全部定义的用例。只比较记录，不执行模型或日志内容，不转换原始聊天，不评判回答语义或耗时。
- 每次输入及每条完整 MCP 请求不超过 1 MiB，采用 UTF-8。每批最多 100 个编号，最多 100 个用例，每例最多 32 条规则、每版 500 个事件。标签长度 1 至 100 个 UTF-16 代码单元。测试集最多 20 层、65,000 个值。数值使用 JavaScript 精度，绝对值不超过 9,007,199,254,740,991。容差按解析后的规范十进制数值比较。高精度标识符建议用字符串。每条协议消息以换行结束。
- CLI 和 MCP 每次启动默认英文。`--lang zh-CN` 切换本次帮助、诊断或工具描述。机器字段与状态码保持原样。程序不联网、不读入参中的路径、不需要账号、不自动安装服务。报告含规则值与部分记录，请在分享或交给客户端前脱敏。客户端另有隐私设置。

## 构建与复测

在源码根目录运行 `node build.cjs` 重建单文件，运行 `node --test tests/core.cjs tests/adapter.cjs` 复测。浏览器测试另需已有的 Playwright 和桌面浏览器，命令见[测试记录](docs/testing.md)。本版为首版，无迁移步骤。替换网页前请导出测试集副本。停用时可移除客户端配置项和解压文件，保留所需的导出数据。
