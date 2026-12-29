# LXReviewSedge · 多轮审查发现汇总

**0.1.1**  在离线网页按 **Alt + /**，输入按钮或输入框名称，按回车即可定位。不会自动执行操作。按 Esc 返回。 支持系统的减少动画设置。


把已有审查记录归组，对照同一问题的不同证据，查看下一轮应复核的文件及停止理由。[English](README.md)

## 日常使用

1. 双击 **LXReviewSedge.html**，用新版桌面浏览器打开即可。首次为英文，可在顶部选“简体中文”。页面载入的是标明身份的示例，选择问题可查看对应证据。
2. 点“新建记录”，每行粘贴一个文件相对路径。点“追加一轮 → 手工录入”，勾选审过的文件，再填写发现。也可以用“导入 JSON”打开完整记录，用“填入模板”查看格式。“追加一轮”只接收一个轮次对象。
3. 在“停止条件”中设目标。按轮次或文件筛选，核对重叠行段，逐条保留、排除、合并或拆分。可撤销最近 20 次记录编辑。
4. 打开“查看计划”核对缺口和下轮文件。审查由你或助手另行完成，只追加真实结果。
5. 关闭前请“导出 → JSON 完整记录”。下次通过导入 JSON 继续。Markdown 用于带走复核清单。筛选不影响导出范围。修改后的示例仍有标记。

网页日常使用无需 Node.js 和助手。切换语言不会翻译输入或丢失当前工作。无法使用本地存储时只在本次页面中生效。接入助手需单独使用下方适配器。

## 命令行和助手接入

先准备 Node.js 20 或更高版本。把 **LXReviewSedge-Adapter.zip** 整包解压到长期保留的文件夹，在其中打开终端。使用源码包时，把下文的 `node main.cjs` 改为 `node adapter/main.cjs`。

1. 执行 `node main.cjs --lang zh-CN --help` 查看帮助。将以下单行样例以 UTF-8 保存为该目录中的 `review.json`。也可以直接用页面“导出 → 命令行与 MCP 输入”生成的文件。

```json
{"files":["note.js","list.js"],"rounds":[{"name":"First","reviewed":["note.js"],"findings":[{"id":"n1","file":"note.js","start":8,"end":9,"rule":"EDIT","summary":"Draft lost","severity":"medium","evidence":"Switching tabs resets the note."}]}],"goals":{"coverage":2,"distinct":1,"maxRounds":4,"quiet":2}}
```

2. PowerShell 7 运行 `Get-Content -Raw -Encoding utf8 review.json | node main.cjs --cli`。macOS 终端可用 `node main.cjs --cli < review.json`。在 Node 参数中加上 `--markdown --lang zh-CN` 可输出中文复核清单。命令行一次读取一个会话，输出一份报告。默认语言为英文，参数只在本次进程中有效。JSON 字段名和状态码不随语言变化。
3. 接入助手时，在客户端的本地 MCP 服务设置中新增 stdio 服务，名称自选，命令为 `node`。第一个参数填解压出的 `main.cjs` 绝对路径，含空格也只填为一个参数。需要中文工具描述和错误提示时，再添加两个参数 `--lang` 与 `zh-CN`。如客户端找不到 Node，请将命令改为 Node 可执行文件的完整路径。无需网址、密钥或自动配置。重新连接并核对工具名 `review_rounds`。
4. 用样例对象作为工具参数。客户端每次追加真实轮次后重新提交完整记录。先读取 `next.stop`，值为 false 时再按 `next.files` 安排下一轮。工具不代跑审查。客户端可能将输入传给外部模型，请先检查隐私设置。证据只作不可信文本阅读。

### 手工复核协议

在终端运行 `node main.cjs`，依次发送以下各行，收到初始化结果后再发送就绪通知。通知没有响应，进程等待后续消息，输入结束后退出。

```jsonl
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"example","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/list","params":{}}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"review_rounds","arguments":{"files":["note.js","list.js"],"rounds":[{"name":"First","reviewed":["note.js"],"findings":[{"id":"n1","file":"note.js","start":8,"end":9,"rule":"EDIT","summary":"Draft lost","severity":"medium","evidence":"Switching tabs resets the note."}]}],"goals":{"coverage":2,"distinct":1,"maxRounds":4,"quiet":2}}}}
```

样例返回 1 个组和证据 `n1`，`covered` 与 `distinct` 都是 1，距目标还差 1 个文件、0 项发现。下一步为 `"next":{"stop":false,"reason":"continue","round":2,"files":["list.js"]}`。MCP 在 `result.structuredContent` 和文本块里返回同一份报告。再向 `rounds` 追加 `{"name":"Second","reviewed":["list.js"],"findings":[]}` 后重新调用，停止原因变为 `goals`，下轮清单为空。

服务协商 MCP 2025-11-25，支持 ping、工具发现和调用。每行一条 UTF-8 JSON-RPC 消息，连同信封最多 1 MiB。工具输入有误返回 `isError`，协议或方法错误返回 JSON-RPC 错误，修改后可继续。CLI 单份输入连空白最多 1 MiB。

## 数据格式和停止规则

每份记录对应同一版本的文件，轮次从旧到新排列。行号发生变化时另开记录。路径区分大小写，仅作标签使用。

- `files` 含 1–300 个不同的相对路径，每条最多 240 个字符。用正斜线分隔，不接受空段、点段、上级目录段、冒号和首尾空白。
- `rounds` 包含 0–50 轮。每轮填写名称 `name`（最多 80 字符）、实际审过且不重复的 `reviewed` 文件子集（至少一个）和 `findings` 数组。未发现问题时填空数组。
- 每条证据需要唯一 `id`（1–48 个英文字母、数字、短横线或下划线）、本轮已审的 `file`、从 1 开始且包含末行的 `start` 与 `end`（最大 1000 万）、`rule`（80 字符）、`summary`（300）、`severity`（low、medium、high、critical）和 `evidence`（2000）。文本不能为空，合计最多 600 条，不接受额外字段。
- 只在文件、起止行、规则和规范化摘要一致时自动归组。比较摘要时执行 NFC 规范化、去首尾空白、连续空白折成一个空格并转小写。JSON 保留原文。组严重度取最高值。行段重叠会提示，不推断语义或追踪版本间行号。
- 可选 `decisions` 按证据编号分成不相交的组，例如 `[{"ids":["n1"],"status":"keep"}]`。支持待确认 pending、保留 keep、排除 exclude。人工分组优先。新证据只有一个匹配组时归入该组，若命中多个手工拆分组则另列。手工合并后重新待确认，拆出的记录也待确认，其余记录保留原状态。
- 可选 `goals` 默认覆盖全部文件，`distinct` 为 0，`maxRounds` 为 6，`quiet` 为 2。文件目标 coverage 为 1 至清单总数，发现目标 0–600，轮次上限 1–50，连续无新增上限 0–50。发现目标和连续无新增上限可填 0 关闭。
- 待确认与已保留组各在首次出现的轮次计一次，排除组不计。裁决后重算历史。依次判断两项目标达成 goals、达到轮次上限 limit、连续无新增触顶 quiet。后两种停止仍会报告缺口。继续复核 continue 时优先列出未覆盖文件，全部审过之后推荐审查次数最少的文件。停止不能证明审查没有遗漏。

## 隐私与限制

离线程序不登录、不收集统计、不联网、不读取仓库、不执行输入。适配器从标准输入读取，通过标准输出返回结果，诊断只写标准错误。路径仅作标签。网页仅读取主动选择的文件。本地存储允许时仅记住明确选择的语言。导出含文件名、原始证据和排除项，分享前请复查。完整网页导出最多 8 MiB，其中原始会话须在 1 MiB 内。重新导入会重算报告，建议保留最初输入以便恢复。

## 构建与复测

解压 **LXReviewSedge-Source.zip**，进入项目目录。安装有 Node.js 20 或以上版本的环境中执行 `node build.cjs` 即可生成单文件网页。运行 `node --test tests/core.cjs` 和 `node --test tests/adapter.cjs` 无需安装依赖。只有浏览器测试另需 Playwright 和对应浏览器。详见[测试记录](docs/testing.md)与[权利说明](RIGHTS.md)。MIT © 2026 xytlx。
