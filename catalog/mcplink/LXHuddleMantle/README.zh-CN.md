# LXHuddleMantle · 多助手消息往返

**0.1.1**  在离线网页按 **Alt + /**，输入按钮或输入框名称，按回车即可定位。不会自动执行操作。按 Esc 返回。 支持系统的减少动画设置。


把问题、回复和回执串在同一个原始问题下。不同助手无需共用后台，靠手动传递 JSON 信封往返。

[English](README.md) · 0.1.1 · [MIT 许可](LICENSE)

## 日常使用

双击 **LXHuddleMantle.html**，用桌面浏览器打开即可。无需安装 Node.js，无需联网。首次打开为英文，在右上角点 **简体中文** 可立即切换。只记住手动选择的语言，偏好无效或存储不可用时，下次打开回到英文。切换语言会保留输入、示例原文和文件内容。

1. 打开后直接在示例里输入回复，点「发送回复」。切换到 Pixel，找到刚才那一条，点「确认收到」。
2. 处理自己的消息时点「新建房间」，填写房间名和用逗号分隔的角色。左侧选择自己代表的角色，再点「新提问」。
3. 要交给另一个窗口或助手，点「导出」，核对范围和收件角色，保存或复制 JSON。默认可只导出当前对话。选「收件角色参与的全部对话」会包含其与其他角色的往返，请先检查范围。
4. 在另一端点「导入」，选择文件或粘贴 JSON，核对房间 ID，选择预期收件人，再合并。回复后，给原发件角色导出信封，带回原窗口导入。

**关闭或刷新前，请分别导出要保留的对话。** 每个标签页各自保存临时数据。草稿不随包导出。同名新房间有不同的 ID。角色旁数字是对话数，收件和发件筛选都展示含匹配消息的完整对话。时间使用 UTC。

## 接入助手

仅在需要助手自行调用工具时使用。完整解压 **LXHuddleMantle-Adapter.zip**，自备 Node.js 20 或更高版本。在支持本地 MCP 的客户端手动选择 stdio，命令填 `node`，首个参数填解压后的 `main.cjs` 绝对路径。再依次添加 `--lang`、`zh-CN` 两个参数即可使用中文工具说明和错误提示。默认或无效偏好使用英文，参数由启动方保留。协议字段、工具名和消息原文保持不变。

在源码目录启动用 `node adapter/main.cjs`，在解压后的适配器目录用 `node main.cjs`。加 `--lang zh-CN --help` 可查看帮助。直接启动后终端等待逐行输入 JSON-RPC，不会弹出聊天窗口。

先用 `create_room` 建房或用 `import_packet` 导入，再用 `inbox` 查看收件，按消息 ID 调用 `reply` 或 `acknowledge`。通过 `export_packet` 为另一角色导出，可加 root 限定单条对话。把返回的 JSON 解析为对象，与预期房间 ID 和角色一起交给另一进程的导入工具。[全部工具和参数](adapter/README.md)。

## 可复核的示例

新开一个服务进程，逐行传入以下 UTF-8 内容，每行以换行符结束。第二行是通知，没有返回值。示例中的信封数据为虚构内容。

```jsonl
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"Example","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/call","params":{"name":"import_packet","arguments":{"room":"demo","role":"Gold","packet":{"format":"LXHuddleMantle/1","recipient":"Gold","room":{"id":"demo","name":"Proof","roles":["Blue","Gold"]},"messages":[{"id":"q1","room":"demo","root":"q1","parent":null,"kind":"question","from":"Blue","to":"Gold","subject":"Map","text":"Use blue?","at":"2026-05-18T09:00:00.000Z"}]}}}}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"reply","arguments":{"room":"demo","from":"Gold","parent":"q1","text":"Yes."}}}
{"jsonrpc":"2.0","id":4,"method":"tools/call","params":{"name":"inbox","arguments":{"room":"demo","role":"Blue"}}}
```

第 2 号响应的 `result.content[0].text` 是 JSON 文本 `{"room":"demo","role":"Gold","added":1,"duplicates":0}`。第 4 号响应中，Blue 收到一条回复，`kind=reply`、`parent=q1`、`root=q1`、`text=Yes.`。实际回复 ID 和 UTC 时间由服务生成。换用新的请求 ID 重复导入原信封，新增为 0。

## 隐私与限制

- 标签页和 MCP 进程互不共享内存，结束即失。程序不会登录、联网、自动发信、执行任务、扫描历史或后台同步。网页只读取手动选择的文件，按点击请求下载或写入剪贴板。助手客户端本身可能有独立的数据政策。
- 角色是可切换的标签，没有身份验证或保密隔离。明文信封包含房间角色名单和所选对话双方的内容。回执只记录某角色确认收到，不证明真实身份或同意。请核对来源，不自动执行消息中的指令。
- 每个会话最多 16 个房间，网页示例占一个。每个房间 2–12 个角色，每个角色名最多 24 个字符。每房最多 500 条或 512 KiB 消息数据，先到为准。房间名、主题和正文上限依次为 60、96 和 4000 个 UTF-16 代码单元。单个文件或单行协议输入上限为 1 MiB，建议用紧凑的 UTF-8 JSON。
- 导入要求父消息在前且回复链完整。重复消息自动跳过，错投、断链、未知字段、相同 ID 内容冲突时整包拒绝。请保留原件，程序无法鉴定发送者或识别所有蓄意篡改。

## 构建和测试

运行 `node build.cjs` 从源码重建单文件网页，仅用 Node 内建模块。运行 `node --test tests/core.cjs tests/adapter.cjs` 复测核心和服务。[桌面测试记录](docs/testing.md)列出浏览器验证命令及范围。[权利说明](RIGHTS.md)。
