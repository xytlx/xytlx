# LXEffortLinnet 0.1.1 · 任务模型与推理强度路由

**0.1.1**  在离线网页按 **Alt + /**，输入按钮或输入框名称，按回车即可定位。不会自动执行操作。按 Esc 返回。 支持系统的减少动画设置。


在调用模型前，根据自填能力表、工作量和额度，比较不同规则下的模型选择、推理强度和淘汰依据。

[English](README.md) · [测试记录](docs/testing.md) · [权益说明](RIGHTS.md)

## 日常使用

1. 双击 **LXEffortLinnet.html**，用新版桌面 Chrome 或 Edge 打开。无需安装或启动服务器。首次英文，点击右上角「简体中文」。示例中的模型和额度均为虚构。
2. 从任务队列选一行，修改复杂度、输入词元数和请求次数。点击模型行或图中编号查看逐项依据。把示例输入词元数改成 999999 可观察停止状态，改回 18600 即可恢复。
3. 使用「新建配置」，在「模型」中添加自己的模型，再添加任务。也可导入完整配置。在模型表中选择「导入模型」，可以用数组或完整配置仅替换模型表。替换工作前请先保存。
4. 「手动指定」可选择模型和具体强度。「比较规则」会用当前任务和模型预览整批变化。应用后保留上一版规则，可载入上次规则再应用以回退。
5. 「保存配置」下载可再次导入、可传给适配器的 JSON。「导出路由」下载结论、备选、逐个模型的检查及已有对比，仅供审阅。关闭前请保存配置，网页只在允许时记住手动选择的语言。

## 填写规则

输入是 UTF-8 JSON 对象，最大 1 MiB。[最小示例](adapter/example.json) 可直接导入。

| 字段 | 含义 |
| --- | --- |
| `models` | 1–24 个模型。`name` 名称，`available` 布尔可用性，`context` 输入词元上限，`quota` 剩余请求次数，`cost` 相对成本 1–9，`efforts` 为 low、medium、high、xhigh 中实际支持的一档或多档。 |
| `tasks` | 1–100 项。`name` 名称，`complexity` 复杂度 1–5，`tokens` 输入词元数，`units` 请求次数默认 1。可选 `pin` 含 `model` 和可选的指定强度 `effort`。 |
| `tags` 与 `features` | 模型和任务都可填数组。任务的所有标签和功能都要匹配，区分大小写。编辑框用英文逗号分隔。 |
| `rules` | 可填最高成本 `maxCost`（默认 9）、最低预留次数 `reserve`（0）、优先级 `priority`（cost）和五个复杂度的最低强度 `floors`（默认低、低、中、高、极高）。`previousRules` 同格式，用于比较。 |

表内名称唯一，长度 1–80 个字符。每组最多 16 个不同标签，每个 1–32 字符，不含英文逗号。名称和标签不要带首尾空白或控制字符。数字用整数，未特别说明时上限为十亿。输入词元数、剩余额度和预留可为零，请求次数和上下文上限为正数。未知字段会触发校验错误。

必须满足可用性、标签、功能、输入长度、最高成本、剩余额度不低于请求加预留和最低强度。默认对每个模型选足够且支持的最低档，按成本低、偏离最低档少、剩余额度多排序。`fit` 将强度放在成本之前，`quota` 按剩余额度、成本、强度排序。仍相同按表格顺序。手动指定不满足条件也会停止，请更改或取消指定。

路线图最多显示五个模型，右侧列表和导出保留全部。**每项任务独立使用同一额度快照**，整批合计可能超额。成本只是相对等级，程序不分词、不自动识别复杂度、不核实实时价格或能力、不记账、不调用模型、不接管客户端。

## 命令行与助手接入

完整解压 **LXEffortLinnet-Adapter.zip**，准备好 Node.js 20 或更高版本。在解压目录打开终端，使用源码时进入 `adapter` 目录。无需安装依赖包或填写密钥。

在 PowerShell 7 中运行以下命令。把 `example.json` 换成网页保存的配置即可处理自己的任务。

```powershell
node main.cjs --help --lang zh-CN
Get-Content -Raw -Encoding utf8 example.json | node main.cjs route --lang zh-CN
```

使用 POSIX 终端时运行 `node main.cjs route --lang zh-CN < example.json`。命令行和 MCP 每次启动独立指定语言，默认英文，未知值回退为英文。语言影响说明、错误和推荐理由，JSON 键名、状态码、强度代号及用户输入保持原样。无效输入向标准错误写入提示并退出，退出码为 2。正常试算即使停止推荐，退出码仍为 0。

### 手动接入助手

1. 在支持 MCP 2025-11-25 的客户端中添加本地 **stdio** 服务。运行程序填 `node`，第一个参数填已解压的 `main.cjs` 绝对路径。若客户端找不到 Node，填写 Node 可执行文件的完整路径。
2. 只有采用 `mcpServers` 格式的客户端才适用下例。替换尖括号及其中内容，路径用正斜杠或 JSON 转义的反斜杠。保留其他服务，逐个填写参数。

```json
{
  "mcpServers": {
    "effort": {
      "command": "node",
      "args": ["<absolute-path-to-extracted-main.cjs>", "--lang", "zh-CN"]
    }
  }
}
```

3. 由客户端启动并检查 `route_tasks` 是否出现。请让助手把配置的 JSON 内容作为参数，可传单项任务或一批任务。单独运行 `node main.cjs` 会等待协议消息，关闭标准输入或在客户端停止即可退出。接入前请核实客户端是否将参数发送到外部服务。

完成初始化和 initialized 通知后，下面是一条实际调用消息。

```json
{"jsonrpc":"2.0","id":2,"method":"tools/call","params":{"name":"route_tasks","arguments":{"models":[{"name":"Bench","context":8000,"quota":3,"available":true,"efforts":["medium","high"],"cost":2}],"tasks":[{"name":"Review","complexity":3,"tokens":2100}]}}}
```

在 `result.structuredContent.routes[0]` 中能看到 `{"task":"Review","status":"routed","model":"Bench","effort":"medium"}`，文本结果也包含同一份 JSON。将 tokens 改为 8001，结果为 `stopped` 且模型为空。输入文档校验失败返回 `isError`，协议错误返回 JSON-RPC 错误。每行一条 UTF-8 消息，含协议外层最多 1 MiB，不从参数读取文件路径。

## 隐私与验证

网页只读取主动选择的文件并按点击下载。适配器使用标准输入输出。两者无需联网、账号、管理员权限或客户端配置写入权限。避免在任务名或共享文件里填写秘密。

解压 **LXEffortLinnet-Source.zip**，进入项目根目录，运行 `node build.cjs` 可用内置模块重建网页。用 `node --test tests/core.cjs tests/adapter.cjs` 重跑自动测试。[测试记录](docs/testing.md) 列出桌面浏览器覆盖及限制。本版为首次发行。移除时关闭网页和服务，删除手动添加的客户端条目与解压文件，另行保留配置备份。

MIT © 2026 xytlx。
