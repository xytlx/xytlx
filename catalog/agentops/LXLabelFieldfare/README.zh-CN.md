# LXLabelFieldfare · 议题标签与看板规则预演

**0.1.1**  在离线网页按 **Alt + /**，输入按钮或输入框名称，按回车即可定位。不会自动执行操作。按 Esc 返回。 支持系统的减少动画设置。


在修改看板自动化之前，先用本地历史试跑。你可以查看每张卡片的去向、哪条规则胜出、有没有循环，以及修改规则后哪些结果发生变化。

[English](README.md) · MIT · 0.1.1

## 日常使用

1. 双击 **LXLabelFieldfare.html**，用桌面浏览器打开。右上角选择 **简体中文**。网页不需要安装 Node、登录或联网。若只有源码，请在源码根目录先运行一次 `node build.cjs`。
2. 示例自动完成首次预演。选中 **#142**，查看右侧事件追踪。添加 ready 后，R01 和 R02 同为 80 分，R01 排在前面，卡片从 Queue 移到 Active。点「预演前」或「预演后」可切换快照。
3. 打开「规则」，选 R02，把优先级改为 95，点「应用并预演」。在「对比」中展开「对比步骤」，可见 #142 由于已有 blocked 标签而留在 Queue。最终移动数从 5 张降为 4 张。「恢复基线」撤回对规则组的更改。「设为基线」将当前规则作为下次对比的起点。
4. 点「导入」，选择 UTF-8 CSV 历史、JSON 项目或规则文件，也可粘贴内容。「编辑当前 JSON」可修改副本。只导入历史会沿用当前规则，只导入规则会保留当前议题和事件。可按「运行预演」返回完整结果。
5. 点「导出」。**项目**保留历史、规则和基线，可供下次导入。**规则**可单独复用。**报告**供查阅逐轮证据、逐项建议和保护清单，不能用于恢复项目。替换规则或基线之前，请单独导出项目备份。

网页仅在能使用本地存储时记录明确选择过的语言。首次打开、偏好无效或读取失败时为英文。切换语言不翻译标题、标签、列名或原始数据。项目内容只在当前页面内存中，关闭前请导出。分享文件之前请先脱敏。

## 编写回放历史

网页 CSV 需要以下表头。每个编号第一行写初始快照，后续行留空第 2 至 5 列。同一行多个标签用竖线分隔。含逗号的值用双引号括住，内部双引号写两次。标签本身含竖线时请改用 JSON。

```csv
id,title,status,state,labels,type,value
73,Review release,Queue,open,docs|help,add,ready
73,,,,,move,Done
```

JSON 项目可参考适配器的 `sample.json` 或下方请求的 `arguments`。字段名和枚举固定。

| 字段 | 格式和限额 |
| --- | --- |
| version | 整数 1 |
| issues | 1–100 个初始快照。id 为唯一字符串，title 是标题，status 是看板列，state 取 open 或 closed，labels 是最多 32 个不重复标签组成的列表。 |
| events | 1–200 个有序事件。每项用 id 引用议题。 |
| rules | 0–50 条。id 为唯一字符串，priority 为 0–999 整数，on 为触发事件，then 为动作。enabled 可选，默认启用。 |
| baseline | 可选的基线规则列表，使用相同历史和轮次上限。 |
| limit | 每条外部事件最多 1–32 轮匹配，默认 16。 |

事件通过 type 指定。add、remove 的 value 为标签，move 的 value 为列名，close、reopen 不填 value。规则的 on 省略 value 时匹配该类任意值。可选的 if 支持 has 含有指定标签、lacks 缺少指定标签、status 位于指定列和 state 处于指定议题状态。各项须同时满足。then 只写一个动作。

事件按输入顺序执行。每次变更后，所有条件读取同一个快照。每轮每条规则最多命中一次。列、开关状态和每个标签分别仲裁，优先级高者胜，同分按列表顺序。胜者即使无需变更，也会阻止同一字段的其他写入。实际发生的变化一起触发下一轮。重复输入且状态不变时跳过本次连锁。未匹配指外部变更找不到规则，正常结束的后续轮次单独标出。快照和有序事件批次重复时判为循环。循环或超过轮次上限会停止该链，后续外部事件从最后状态继续，请勿直接采信被截断的结果。

移动按初始列和最终列的差异计数。冲突包括同分争用、优先级覆盖和同一事件链中的连续改写。一张卡片可能同时命中冲突与循环。对比会记录过程差异，即使最终状态相同。

## 命令行与助手接入

日常双击网页即可使用。需要批处理或连接助手时，完整解压 **LXLabelFieldfare-Adapter.zip**，在该文件夹打开终端。源码用户进入 `adapter` 文件夹。需要 Node.js 20 或更高版本，无需安装依赖。

- 查看中文帮助可运行 `node main.cjs --lang zh-CN --help`。
- 在 PowerShell 7 中运行 `Get-Content -Raw -Encoding utf8 sample.json | node main.cjs --run --lang zh-CN`。在 macOS 终端可运行 `node main.cjs --run --lang zh-CN < sample.json`。示例含 9 个议题，预期 5 张移动、3 张冲突、1 张循环。处理自己的数据时将文件换成网页导出的项目 JSON。标准输入每次一份完整项目，标准输出为 JSON 报告，失败时写入标准错误并返回非零退出码。
- 助手客户端中新建本地 **stdio** 服务。命令填 `node`，第一个参数填解压后 `main.cjs` 的绝对路径。若用源码则指向 `adapter/main.cjs`。需要中文时再分开加入 `--lang` 与 `zh-CN`。不加 `--run`。启动服务后启用工具 `replay_board`，将完整项目对象作为工具参数传入。适配器不读取用户路径、不记录语言、不配置客户端。每次启动默认英文，参数只改变描述、提示、建议和保护清单的语言。
- 服务本身不联网，客户端可能将输入和结果交给外部模型。请先确认客户端的数据处理方式，只传入可分享的内容。

要手动核对协议，在适配器目录执行 `node main.cjs`。服务静默等候输入。依次发送以下 UTF-8 单行消息，收到初始化响应后再发送通知。服务协商版本为 2025-11-25，遇到其他版本时返回该支持版本。

```jsonl
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"example","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/list","params":{}}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"replay_board","arguments":{"version":1,"issues":[{"id":"7","title":"Check docs","status":"Queue","state":"open","labels":[]}],"events":[{"id":"7","type":"add","value":"ready"}],"rules":[{"id":"A","priority":50,"on":{"type":"add","value":"ready"},"then":{"type":"move","value":"Active"}},{"id":"B","priority":50,"on":{"type":"add","value":"ready"},"then":{"type":"move","value":"Hold"}}]}}}
```

应收到编号 1、2、3 的响应。第 3 条的 `result.structuredContent.summary` 中 moved 与 conflicts 均为 1。规则 A 与 B 同分，A 在前，议题 7 移到 Active，B 的结果为 conflict，winner 是 A。文本内容携带相同 JSON。业务参数错误返回 isError，协议错误用 JSON-RPC 错误表示。关闭输入流即可退出。

## 边界与复测

字符串单行且区分大小写。编号限 40 字符，标题限 160 字符，标签与列名限 80 字符。网页输入、完整项目、命令行输入和单条 MCP 消息各限 1 MiB，每组规则最多 10,000 条决策。超限请分批。工具不读取线上议题、不写回看板、不生成可执行工作流，也不模拟平台权限、并发调度和异步时序。

源码根目录运行 `node build.cjs`、`node --test tests/core.cjs`、`node --test tests/adapter.cjs`。桌面测试见 [测试记录](docs/testing.md)，许可见 [权益说明](RIGHTS.md)。更换版本前保留旧文件及导出项目，程序不会自动升级或迁移。
