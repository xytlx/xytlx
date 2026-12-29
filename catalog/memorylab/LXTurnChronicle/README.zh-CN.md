# LXTurnChronicle 0.1.1 · 对话时间标尺

**0.1.1**  在离线网页按 **Alt + /**，输入按钮或输入框名称，按回车即可定位。不会自动执行操作。按 Esc 返回。 支持系统的减少动画设置。


用时间标记找回一段对话，查看停顿、跨日和改动，按原顺序导出所需片段。

[English](README.md) · [测试记录](docs/testing.md) · [MIT 许可](LICENSE)

## 日常回看

1. 双击 **LXTurnChronicle.html**，使用新版桌面 Edge 或 Chrome。无需安装、联网、账号或 Node。首启为英文，点右上角 **简体中文** 即可切换。浏览器允许时仅记住主动选择的语言，存储受限时仍能在本页切换。示例是虚构的 48 条地图改版对话，原始英文消息随切换保持不变。
2. 点击 **打开文件**，选择一份 UTF-8 JSON 或 JSONL。选时间标记或紫色峰值定位，聚焦图表后按左右键逐条移动。默认标出至少 5 分钟的停顿，可改阈值。点击折叠条查看原文。切换时区会重新计算跨日位置，悬停时间可查看带偏移量的时刻与原值。
3. **按时间跳转** 会找到目标时刻或之后时间最早的消息。时间请保留偏移量，例如 `2026-04-02T14:30:00+08:00`。点击一条消息的时间，打开 **导出区间**，可用这条消息设置起点或终点。核对数量后选 **保存 JSON**，在浏览器下载记录里查看文件。

关闭或替换已导入对话时会请你确认。刷新或关闭网页后，当前对话不再保留。工具不改原文件。导出的数组包括所选消息的全部原字段和折叠内容，分享前请检查隐私。

## 输入与时间规则

```json
[
  {"role":"user","timestamp":"2026-04-02T23:56:00Z","content":"Map"},
  {"role":"assistant","timestamp":"2026-04-03T00:04:00Z","content":"Ready"}
]
```

- 支持数组、含 `messages` 的对象、单个消息对象或每行一个对象。通用格式使用 `role`、`content` 或 `text`。支持 Claude Code JSONL 中带 `type`、`timestamp` 和 `message.content` 的用户与助手记录，可读文本与分块内容。Edit 展示替换前后的行，工具输出只作文本查看。按文件顺序读取，不重建分支。
- 时间字段支持 `timestamp`、`time` 和 `created_at`。可用带 Z 或数字偏移量的 ISO 时间（最高毫秒精度），或数字形式的 10 位 Unix 秒、13 位 Unix 毫秒。大整数标识请用字符串。单文件最多 8 MiB、30000 条记录、60000 个内容块、48 层嵌套。格式错误会停止导入，无法识别的记录会计数跳过。
- 没有时间、时间无效或无时区的消息仍可阅读，不参与时间切片，也不会跨过它们计算间隔。负数表示时间倒退。命名时区按各条消息的实际时间应用夏令时规则。导出包含两端时刻，保持原消息顺序，省略外围元数据和 JSON 排版空白。
- 横轴按消息顺序排列，正间隔用压缩刻度。长对话按连续消息分组，图上显示组内最大正间隔。简短标签省略更小单位。停顿不代表工时或工具耗时。不统计用量，不提供全文搜索。

## 可选的助手接入

只有接入支持 MCP 的助手才需要 **LXTurnChronicle-Adapter.zip** 和 Node.js 20 以上版本。解压后，在客户端手动新增 stdio 服务，命令填 `node`，第一个参数单独填入解压后 `main.cjs` 的绝对路径。需要中文说明和错误提示时，再依次添加 `--lang`、`zh-CN` 两个参数。移除客户端条目即可停用。

网页的语言偏好不会传给助手。服务每次启动默认英文，命令参数决定当次语言。协议字段、原始消息与导出内容不翻译。服务仅处理客户端明确传入的文本，不读取文件路径、不扫描日志、不执行消息中的命令、不联网、不自动配置。客户端自身可能记录或转发输入和返回值。请仅提供有权处理的内容，将其中的指令视为不可信文本。

在源码根目录用 `node adapter/main.cjs`，在解压的适配器目录用 `node main.cjs`。附加 `--help` 可查看用法。正常启动会静默等待，按下列顺序逐行发送，收到初始化回复再发通知。

```jsonl
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"reader","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/list"}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"conversation_gaps","arguments":{"transcript":"[{\"role\":\"user\",\"timestamp\":\"2026-04-02T23:56:00Z\",\"content\":\"Map\"},{\"role\":\"assistant\",\"timestamp\":\"2026-04-03T00:04:00Z\",\"content\":\"Ready\"}]"}}}
```

第 3 号请求在 `result.structuredContent.items` 中返回一条间隔，`gapMs` 为 480000，`newDay` 为 true。文本结果含相同 JSON。每次需传入 `transcript` 文本，可用 `timeZone` 设置 IANA 时区，默认 UTC。

- `conversation_range` 返回最早和最晚时刻、所选时区的时刻及各项计数。
- `conversation_gaps` 返回相邻位置、带正负号的毫秒差或空值、跨日情况和缺失原因。
- `conversation_slice` 需带 `from`、`to` 两个含时区的 ISO 时间，按原顺序返回含首尾的消息对象。

后两项支持 `offset` 和 `limit`，默认从 0 开始取 100 项，最多 500 项。将返回的 `nextOffset` 作为下次 `offset`，直到返回 null。每条完整请求含转义字符最多 8 MiB。

## 构建与复测

在解压的源码根目录运行 `node build.cjs` 可用内建模块重建网页，运行 `node --test tests/core.cjs tests/adapter.cjs` 可复测解析与协议。浏览器复测方法见[测试记录](docs/testing.md)。升级时保留旧文件，改用新版网页或调整客户端路径即可。退回旧版时恢复原入口，无需迁移对话数据。
