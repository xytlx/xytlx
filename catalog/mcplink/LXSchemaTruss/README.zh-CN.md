# LXSchemaTruss 0.1.1 · MCP 工具可见性体检

**0.1.1**  在离线网页按 **Alt + /**，输入按钮或输入框名称，按回车即可定位。不会自动执行操作。按 Esc 返回。 支持系统的减少动画设置。


多台服务器已经上报工具，助手却只看得见其中一部分时，可以导入两侧快照，找出具体差异，再试算描述长度、字节上限和来源顺序的影响。

[English](README.md) · [实测记录](docs/testing.md) · [权益说明](RIGHTS.md) · [MIT](LICENSE)

## 双击使用

双击 **LXSchemaTruss.html**，用当前版本的桌面浏览器打开。无需账号、联网、终端或安装程序。首次使用显示英文。右上角点“简体中文”即可切换，已有输入和选择保留。本机仅记住手动选择的语言，偏好无效时回到英文，存储不可用时仍能在本次会话切换。

1. 先看内置示例。点“缺失”可查看助手侧缺少的四项，点“模式变化”并选择工具名可查看变化路径与前后值。
2. 换成自己的数据时，选“编辑清单”→“从空白开始”。每台服务器用一个唯一来源名。左侧粘贴服务器完整的 tools/list 响应，右侧粘贴助手同来源的可见列表，也可分别点“选择文件”。例如左侧填 `[{"name":"read"},{"name":"scan"}]`，右侧填 `["read"]`。有多台时点“添加来源”。请清除示例后再输入自己的快照，避免混入示例条目。
3. 点“开始核对”。格式错误时可在原位置改正重试，“取消”保留上次结果。点选任意工具行，查看其字节、模式变化或原始定义。
4. 修改字节上限、保留描述长度，或用来源旁的上下箭头调序。“还原”恢复原始顺序、默认上限及完整描述。实测清单差异和模拟超限分别显示。
5. 点“导出报告”，在浏览器下载列表中取回 JSON。所有行都在 `report` 内，另有示例标志和当前语言的说明。原始输入请自行留存。关闭页面后不会自动恢复工作。

## 命令行一次核对

解压 **LXSchemaTruss-Adapter.zip**，在解压目录打开终端。需要 Node.js 20 或更高版本，无须安装依赖。查看中文帮助可运行 `node main.cjs --lang zh-CN --help`。在 PowerShell 试运行以下命令。

```powershell
'{"sources":[{"name":"lab","reported":[{"name":"read","inputSchema":{"type":"object"}},{"name":"scan","inputSchema":{"type":"object"}}],"visible":["read"]}],"budget":47}' | node main.cjs --lang zh-CN --audit
```

仅从标准输入读取一个 UTF-8 JSON 文档。标准输出为报告，输入错误时向标准错误输出提示，退出码为 2。参数语言默认英文，`--lang zh-CN` 只影响本次进程的帮助、提示和工具说明。工具名称、输入、JSON 键与状态码始终保持原样。

## 接入助手

1. 在支持本地 stdio 的助手中添加名为 LXSchemaTruss 的服务。命令填 `node`，或本机 Node 可执行文件的完整路径。
2. 第一个参数单独填解压后 `main.cjs` 的绝对路径。中文提示再依次添加两个参数 `--lang` 和 `zh-CN`。不要加 `--audit`。不需要身份凭证。从源码根目录启动时用 `node adapter/main.cjs`。
3. 重新连接服务，确认出现 `audit_visibility` 工具。把上面单引号内的 JSON 作为工具参数。仍需主动提供两侧快照，服务无法自行读取助手或其他服务器的内部清单。
4. 也可在终端执行 `node main.cjs`，启动后安静等待输入属正常。每次粘贴一行，收到初始化响应后再发第二行。第二行为通知，没有回复。关闭标准输入即可停止。

```
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"demo","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/list"}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"audit_visibility","arguments":{"sources":[{"name":"lab","reported":[{"name":"read","inputSchema":{"type":"object"}},{"name":"scan","inputSchema":{"type":"object"}}],"visible":["read"]}],"budget":47}}}
```

调用成功后，文本内容与 `structuredContent` 表示同一份报告。read 和 scan 的定义各占 47 B，共 94 B。按 47 B 上限，`summary.fit` 为 1，`summary.missing` 为 1，`firstOver.name` 为 scan。read 只有名称可见，模式比较状态为 unknown。缺失原因 `cause` 为 null。协议错误返回 JSON-RPC 错误，清单错误返回 `isError: true`，可改正重试。协议目标为 MCP 2025-11-25，使用 UTF-8 每行一条消息，无 HTTP 监听或自动配置。

## 输入与判读边界

- `sources` 含 1 至 32 个来源，各含唯一的 `name`、上报的 `reported` 和可见的 `visible`。两侧均接受数组、含 `tools` 的对象或含 `result.tools` 的响应。出现非空值的 `nextCursor` 时拒绝导入，请先合并所有页。已确认空清单可用 `[]`。不完整的快照不能证明工具真实缺失。
- 上报项必须是带非空名称的对象，可见项也可直接用工具名字符串。名称上限 128 个 UTF-16 单元，不含 ASCII 控制符。描述应为字符串，输入和输出模式应为对象。对象键应唯一，数值须为有限数，整数须在安全精度内。程序不做完整 JSON Schema 语义验证。
- 每侧合计最多 2,000 项。压紧后的请求不超过 1 MiB，网页会为模拟参数预留空间。CLI 文档和 MCP 每一行含外层消息也各限 1 MiB。嵌套深度含外层最多 48 层。拆分后的结果应分别判读。
- 按来源和区分大小写的名称精确匹配。同来源重名按出现序号配对，身份可能有歧义。跨来源同名分别统计。任一侧缺输入模式时无法比较，否则按结构比较 `inputSchema` 和 `outputSchema`，忽略对象键顺序，保留数组顺序。每对最多列出 12 处 JSON Pointer 路径。描述变化另记。程序不解析别名，不测试权限或调用所列工具。
- 对每个上报对象按 JavaScript 紧凑 JSON 序列化后计算 UTF-8 字节并求和，排除列表分隔符、响应外壳和客户端附加说明。`keep` 仅按 Unicode 码点截取顶层 description，范围 0 至 1,048,576，留空或 null 全部保留，0 保留空字符串字段。原文和嵌套模式不改写。`order` 中每个来源名正好出现一次，默认按输入顺序，源内顺序不变。
- 自备数据的 `budget` 默认 64,000 B，示例为 3,200 B，可设为 0 至 1,000,000,000。模拟累计末端 `end` 不超过上限即视作可容纳，越界后继续累计，不跳过前项。`start` 是此前累计值，页面按第 1 个字节起显示闭区间。助手侧新增项不占模拟字节。这些是假设设置，无法据此推断词元、客户端规则或缺失原因。

## 隐私、复测与移除

只处理有权使用的快照。程序不联网、不执行输入、不记录输入日志、不写助手设置。报告含来源、名称和变化路径，分享前请检查。助手宿主可能按自身规则处理请求。如需全程仅在本机处理，请直接使用网页或 CLI。

解压 **LXSchemaTruss-Source.zip**，进入顶层目录执行 `node build.cjs` 可重新生成网页。执行 `node --test tests/core.cjs tests/adapter.cjs` 复测。浏览器测试见 [docs/testing.md](docs/testing.md)。移除时断开手动创建的助手服务条目，再移除本地副本。如需回退，打开保留的旧版文件并把助手指向对应适配器。
