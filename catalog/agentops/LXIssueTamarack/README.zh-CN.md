# LXIssueTamarack · 跨仓库里程碑看板

**0.1.1**  在离线网页按 **Alt + /**，输入按钮或输入框名称，按回车即可定位。不会自动执行操作。按 Esc 返回。 支持系统的减少动画设置。


把不同仓库里的里程碑和单独议题归入同一个发布目标，核对剩余工作、日期差异和重开事项。

[English](README.md) · [命令行与 MCP](adapter/README.md) · [测试记录](docs/testing.md)

## 日常使用

只需 **LXIssueTamarack.html**。双击后用启用 JavaScript 的桌面浏览器打开，无需安装、联网或登录。首次为英文，点右上角“简体中文”即可切换。语言偏好仅保存在当前浏览器，存储受限时本次切换仍然有效。无效偏好会回退到英文。系统控制的文件选择器、日期格式和下载提示可能沿用系统语言。

1. 首屏是合成示例，32 项议题中有 8 项未结。点仓库泳道可筛选，再点一次取消。点议题标题查看快照。
2. 选择“导入数据”，选择一个或多个文件，或粘贴下方 CSV。点“导入”后应显示两项议题、一项未结，并提示日期不一致。
3. 选择“调整范围”，设置目标名称、日期，勾选本次发布的里程碑。点“范围外”的 + 可以单独加入议题，用 − 移出。清除单项调整后重新按里程碑判定。
4. 选择“导出”。Markdown 包含完整目标的未结清单，语言随当前界面。JSON 保存规范化快照与映射，供下次单独导入。筛选只影响列表。文件名、议题标题和代码保持原样。关闭标签页前务必导出，程序不会自动保存工作数据。

```csv
repo,number,title,state,milestone,milestone_due
pine/api,7,Retry upload,open,API v3,2027-01-12
pine/ui,7,Focus ring,closed,Winter,2027-01-14
```

## 数据与统计

- 支持 UTF-8 CSV、GitHub 议题和里程碑 JSON 数组，或 `{"repo":"pine/ui","issues":[...],"milestones":[...]}`。议题必需字段为 repo、number、title、state。可从 GitHub 仓库或议题网址及 repository 对象识别仓库。缺少仓库时请按仓库分批导入，填写默认 owner/name。
- state 使用 open 或 closed，reopened 也计入未结。type 为 pr 或含 pull_request 对象的记录单列。milestone 可为名称或含 title、due_on 的对象。CSV 里程碑行使用 type=milestone、repo、title 和可选 due_on。独立的精简里程碑对象请放在 milestones 数组中。
- 仓库名按小写匹配，同仓库同编号算一项。updated_at 或 updatedAt 较新的快照优先，同时间取最后一条，有日期优先于无日期。日期使用 YYYY-MM-DD 或带时区的 ISO 时间戳，按 UTC 计算。截止日依次取议题 due 或 due_on、内嵌里程碑日期或 milestone_due、唯一可用的关联日期、目标日期。多个里程碑日期或与目标日期不同会提示，源数据矛盾请在原始导出副本内修正。
- 初次导入默认选中全部里程碑，未分配议题可手动加入。完全没有里程碑时，默认纳入全部议题。追加保留原选择和单项调整，请手动勾选新增里程碑。里程碑按仓库和精确标题匹配，改名后请重新检查。新快照缺少某条议题不会自动删除旧记录。完整替换请勾选确认。
- 仅在当前范围有可对照的带时间状态变化时显示“状态变化”，按日列出关闭、重开和未结净变化。日期表示观测时间。状态变化不代表完整历史。请提供全部已关闭和未结议题，单靠里程碑汇总无法补全明细。分母为零时无百分比，仍有未结事项时不会四舍五入到 100%。关闭比例不能判断版本能否发布。
- 每个工作区一个目标。每批最多 100 个文件，输入和规范化工作区各限 4 MiB，最多 10,000 条记录、200 个仓库、1,000 个里程碑组。议题标题、里程碑名称和目标名称分别限 512、180、120 个 UTF-16 代码单元。JSON 不保存正文或未知字段，请保留原始导出。

## 可选的 CLI 和助手接入

日常双击 HTML 无需 Node.js。接入助手请完整解压 **LXIssueTamarack-Adapter.zip**，使用 Node.js 20 或更新版本。进入解压目录运行 `node main.cjs --help --lang zh-CN`。将上方 CSV 存为 issues.csv 后，可在 PowerShell 7 执行以下命令。

```powershell
Get-Content -Raw -Encoding utf8 issues.csv | node main.cjs --cli --gaps --lang zh-CN
```

在支持本地 MCP 的客户端中手动添加 stdio 服务。命令为 `node`，第一个参数是解压后 main.cjs 的绝对路径。可再添加两个参数 `--lang` 和 `zh-CN`。不要加 CLI 参数。源码目录下可直接运行 `node adapter/main.cjs`，进程默认静默等待输入。客户端会发现 release_progress 和 release_gaps。将 CSV、JSON 或已保存工作区的**文件正文**作为 data 字符串传入，不接受路径。命令行与服务默认英语，语言参数只改变帮助、错误和工具说明，JSON 键保持不变。

以下为可逐行发送的请求，首行收到响应后再发送下一行。协议版本为 2025-11-25，整行编码后最多 4 MiB。

```jsonl
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"sample","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/list"}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"release_progress","arguments":{"data":"repo,number,title,state,milestone,milestone_due\npine/api,7,Retry upload,open,API v3,2027-01-12\npine/ui,7,Focus ring,closed,Winter,2027-01-14"}}}
{"jsonrpc":"2.0","id":4,"method":"tools/call","params":{"name":"release_gaps","arguments":{"data":"repo,number,title,state,milestone,milestone_due\npine/api,7,Retry upload,open,API v3,2027-01-12\npine/ui,7,Focus ring,closed,Winter,2027-01-14"}}}
```

响应 3 的 content[0].text 包含 total=2、open=1、closed=1、percent=50、conflict=true。响应 4 的 gaps 中只有 pine/api#7。服务本身不读用户文件、不联网、不写回仓库，不修改客户端配置。外部助手可能将正文和结果发送到其他服务，接入前请检查隐私设置和数据授权。

## 验证和版本

0.1.1 为首版。可对照 SHA256SUMS.txt 检查文件。源码包根目录运行 `node build.cjs` 重建网页，`node --test tests/core.cjs tests/adapter.cjs` 运行核心与进程测试。浏览器测试需要另备 Playwright 和桌面浏览器。升级前保留原文件和 JSON 备份。MIT © 2026 xytlx。
