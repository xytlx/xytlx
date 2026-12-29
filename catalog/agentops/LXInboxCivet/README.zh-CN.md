# LXInboxCivet · 议题转助手任务收件箱

**0.1.1**  在离线网页按 **Alt + /**，输入按钮或输入框名称，按回车即可定位。不会自动执行操作。按 Esc 返回。 支持系统的减少动画设置。


把指定负责人的议题整理为带目标、范围、验收条件和来源的工作包。再次导入时识别更新、撤回、改派和本次缺失，避免沿用过期确认。

[English](README.md) · [适配器使用说明](adapter/README.md) · [测试记录](docs/testing.md)

## 日常使用

1. 双击 **LXInboxCivet.html**，用近期桌面浏览器打开。无需账号、安装或联网。首次使用显示英文，右上角点 **简体中文** 即可切换。只在允许存储时记住手动选择的语言。输入内容、议题原文和代码不随界面翻译。
2. 首屏是合成示例。选第一条依次点 **确认工作包 → 领取工作包 → 下载工作包**。选第二条的 **来源与变更** 可以查看两个版本的区别。
3. 点 **导入议题**，选择有权处理的 UTF-8 JSON 或 CSV，也可以粘贴下面的示例。

```csv
ID,Title,Assignee,Status,Team,Priority,Labels,Description,Acceptance,URL
WEB-7,保留筛选条件,Fin,Open,Web,High,导航,切换标签页后筛选条件丢失,来回切换时筛选条件保持不变,https://example.org/issues/7
WEB-8,调整页脚,Bo,Open,Web,Low,排版,检查间距,页脚完整显示,
```

4. 点 **检查字段**，填写目标负责人 `Fin`，核对有效状态和字段映射，再点 **打开收件箱**。只会接收 WEB-7。支持 Linear 风格 JSON、GitHub 风格记录及带表头的 CSV。必需字段为编号、标题、负责人及状态。负责人去掉首尾空格和开头一个 @ 后忽略大小写精确比较。状态需在显示的有效清单中。自定义状态可手动填写。
5. 核对 **来源与变更**，回到 **工作包** 填写目标、范围与至少一条可检验的结果。例如把范围限定为“只调整列表组件”。可主动引用来源标题及原验收条件，逐条检查后确认。领取前可以退回编辑。自己交接时，领取后下载单项工作包。让助手领取时，先保存已确认、尚未领取的清单。
6. **保存审阅清单** 会下载含议题原文、草稿和领取标记的 JSON。请确认文件已保存再关页。下次先导入可信的清单，再导入同一项目的新快照，勾选 **与当前收件箱对比**。已映射字段有改变时撤销旧确认和领取，保留草稿供复查。把 WEB-7 状态改为 Closed 可验证撤回，改派给 Bo 可验证改派。本次缺失不能证明议题已关闭。清单保留变更字段名称，旧内容对照只在当次比较中可见。

## 接入助手

日常使用只需网页。接入 MCP 或运行命令行需另解压 **LXInboxCivet-Adapter.zip**，使用 Node.js 20 或更新版，无需安装依赖。进入解压目录，运行 `node main.cjs --lang zh-CN --help` 可以查看帮助。从源码目录运行时使用 `node adapter/main.cjs`。不带子命令时进程等待标准输入消息。

在支持 MCP stdio 的客户端手动添加服务，命令为 `node`，第一个参数为 main.cjs 的实际绝对路径。以下配置示例需要替换路径。后两个参数设置中文，省略则默认英文。语言参数只作用于当次进程，独立于网页。工具名、数据键和用户数据保持原样。

```json
{"mcpServers":{"inbox-civet":{"command":"node","args":["/absolute/path/to/main.cjs","--lang","zh-CN"]}}}
```

测试时逐行发送以下消息，先等初始化响应再发送通知。通知没有响应。

```jsonl
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"local-reader","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/list"}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"screen","arguments":{"owner":"Fin","states":["Open"],"data":[{"id":"WEB-7","title":"Keep filters","assignee":"fin","state":"Open"}]}}}
{"jsonrpc":"2.0","id":4,"method":"tools/call","params":{"name":"compare_issues","arguments":{"review":{"format":"civet/1","owner":"Fin","states":["Open"],"rows":[{"goal":"","scope":"","checks":[],"source":{"id":"WEB-7","title":"Keep filters","owners":["fin"],"state":"Open","team":"","priority":"","labels":[],"description":"","version":"","url":"","acceptance":""},"fields":[],"change":"new","claimed":false,"confirmed":false}]},"data":[{"id":"WEB-7","title":"Keep filters","assignee":"fin","state":"Closed"}]}}}
```

编号 2 的响应只列出四个 MCP 工具。`screen` 筛选议题，`prepare` 在人工确认后生成工作包，`claim` 领取工作包，`compare_issues` 比较新导出。编号 3 返回 WEB-7。编号 4 复用这份清单，模拟议题关闭，返回的 `result.structuredContent.review.rows[0].change` 应为 `withdrawn`。

通过 MCP 调用时，`tools/call` 中的比较工具名为 `compare_issues`。解压适配器后，命令行仍使用 `node main.cjs compare`。两者都接收 `review`、`data` 和可选的 `mapping`。网页保存的清单可直接作为 `review` 参数。每次都要保存最新返回的清单。详见[命令行实例及参数](adapter/README.md)。

## 限制和隐私

- 每批限一个项目，编号需稳定。单次原始数据最多 500 条、1 MiB，清单连同旧记录最多 500 条、2 MiB。重复项内容一致时合并，编号冲突时需先处理。来源链接可空。未映射字段不参与比较。
- 工具不联网，不启动云会话，不改写平台，不自动处理链接。来源正文属于不可信资料。文件含明文原始内容，建议传给助手前检查和脱敏，另核对客户端会否发送给模型服务方。
- 领取状态只在当前清单中有效，没有跨副本锁或身份认证。请勿导入来历不明的清单。首次发行 0.1.1，保留旧清单和原始文件可回退。
- 从源码根目录执行 `node build.cjs` 重建单文件。用 `node --test tests/core.cjs` 和 `node --test tests/adapter.cjs` 验证核心及适配器。浏览器测试另需 Playwright，环境与命令见[测试记录](docs/testing.md)。

[MIT](LICENSE) © 2026 xytlx · [权益说明](RIGHTS.md)
