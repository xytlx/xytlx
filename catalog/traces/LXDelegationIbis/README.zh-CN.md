# LXDelegationIbis · 助手任务委派审计

从用户主动提供的 JSONL 重建任务层级，核对谁委派了什么、哪些返回有记录、哪些环节缺少证据。每项记录都可回查原始行号。

[English](README.md) · 0.1.0 · [MIT](LICENSE)

## 开始使用

1. 用桌面 Chrome 或 Edge 双击打开 **LXDelegationIbis.html**。无需安装、登录或启动服务器。首次为英文，在右上角选择“简体中文”。首屏标明“示例”。
2. 点“导入 JSONL”，选择有权查看的 UTF-8 文件或粘贴事件，点“开始审计”。试用下列七行应得到三个任务、两个有返回记录的任务和一行跳过记录。
3. 点击分支或任务行，再点“查看原始行”。“有异常”可筛选任务，“跳过的行”只显示行号及原因。在原文件副本修正后可以重新导入。
4. 点“导出报告”，预览并下载文本或 JSON。导出覆盖所有分组，不受筛选限制。按 Alt+/ 查找操作，Enter 聚焦，Esc 返回。

```jsonl
{"type":"root","id":"a","agent":"Kit","task":"Review the field guide."}
{"type":"delegate","id":"b","parent":"a","agent":"Jo","by":"Kit","task":"Check dates."}
{"type":"delegate","id":"c","parent":"b","agent":"Lee","by":"Jo","task":"Compare the two tables."}
{"type":"followup","id":"c","by":"Jo","message":"Include the appendix."}
{"type":"return","id":"c","result":"All dates match."}
{"type":"return","id":"b","result":"Verified against both tables."}
{"type":"return","id":"a","encrypted":true}
```

## 输入与判读

每行一个扁平 JSON 对象，字段名区分大小写且不要重复。请先将不符合格式的记录自行整理成下表结构。每个任务采用唯一字符串 id，不能混用不同运行中重复的编号。标识最多 160 个 UTF-16 单元，不含 ASCII 控制字符。文本字段使用字符串，缺失值不会自动填充。空行跳过，行号按原文件计算。

| type | 含义 | 字段 |
| --- | --- | --- |
| root | 根任务 | id、task、agent，可含 by，不填父项 |
| delegate | 委派 | id、父任务 ID parent、委派人 by、执行人 agent、原始任务 task |
| followup | 后续消息 | id、by、agent、message |
| return | 返回证据 | id、result、agent |

id 也可用 task_id 或 child_id，parent 可用 parent_id，by 可用 delegator，task 或 result 可用 message，result 还可用 evidence。别名值冲突会跳过整行。同样的扁平结构支持 spawn、spawn_agent、followup_task、send_message、complete、completed 和 completion。

- 按精确 ID 跨行匹配，允许乱序。同类后续消息和返回保留输入顺序。不会用结果倒推原始任务，也无法验证身份、时间或成功与否。
- 引用了未声明的父任务会标记“父项缺失”。委派缺少父引用，或只见后续消息、返回记录，则标为“孤立记录”。重复分配保留全部声明，不替用户选择父项。重复 ID 的返回只能归到该 ID。
- 循环边从展示树断开，原父 ID 保留。显示第一级含断开的分组。关系图随选择切换，过大时仅展示附近节点。列表每页 60 行，缩进封顶，JSON 保留从零起算的实际展示深度。
- 覆盖率按有返回事件的 ID 数除以所有已识别 ID 数计算，含孤立记录。缺少返回正文单独标注。未见返回无法证明失败。
- 每次最多 2 MiB、10,000 行，每行上限 64 KiB。格式错误、过长、未知类型和带保护标记的行会被跳过。较大输入按独立分组拆分。

## 隐私和限制

仅在内存处理主动导入的内容，不读取客户端目录，不联网、不解密、不运行输入指令、不改写原件。浏览器仅在可用时记住手动语言选择。刷新或关闭后当前审计清除。

导入前请删除敏感数据。使用 `"encrypted":true` 标出受保护事件。识别到保护标志时整行跳过，不能可靠识别没有标记的密文或秘密。原始行视图会显示已接受行的所有字段，导出包含可读的规范字段，分享前请检查。接入 MCP 的宿主可能按其自身设置留存或转发数据。

## 可选 MCP 与开发

将 **LXDelegationIbis-Adapter.zip** 完整解压。使用 Node.js 22 或以上版本。在支持 stdio 的宿主中添加服务器，命令为 `node`，唯一参数为解压后的 `main.cjs` 绝对路径。调用 `ibis_audit`，传入 `jsonl` 文本，用 `language` 指定 `zh-CN` 或默认的 `en`。详见[连接与手工测试](adapter/README.md)。网页不需要 Node.js。

源码包 **LXDelegationIbis-Source.zip** 解压后在项目目录运行 `node build.cjs` 和 `node --test tests/core.cjs tests/adapter.cjs`。[测试记录](docs/testing.md)另列浏览器复验方法。两种运行入口均不依赖第三方包。可用 SHA256SUMS.txt 核对文件。停用时移除自行添加的 MCP 配置及程序文件，单独保管已导出的报告。
