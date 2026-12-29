# LXClaspRosehip · MCP 交互表单试验台

**0.1.1**  在离线网页按 **Alt + /**，输入按钮或输入框名称，按回车即可定位。不会自动执行操作。按 Esc 返回。 支持系统的减少动画设置。


在离线页面制作偏好表单，预演三种答复。用本地命令行客户端或支持表单的助手验证真实 MCP 交互。版本 0.1.1 · [English](README.md)

## 日常使用

1. 双击 `LXClaspRosehip.html`，使用近期桌面版 Chrome 或 Edge 打开。页面无需安装或联网。首次打开为英文，点击右上角 **简体中文**。已有内容保持原样。点击 **示例** 可载入中文书单样例。
2. 右侧修改答案。点击 **同意** 后查看下方回执，再分别尝试 **拒绝** 和 **取消**。拒绝代表明确说不，取消代表暂不决定。后两种回执不带答案。每次点击会替换前一份回执，需要留存时请逐份点击 **保存 JSON**。
3. 制作自己的表单时点击 **新建**，输入“选择颜色”，添加字段，将字段名称改为“颜色”，英文键名设为 `color`，类型选文本，打开必填并点完成。在预览中填入“青绿”并同意。点击字段可编辑选项、数值范围或字数。改动提问、字段或答案后需重新选择。
4. 请求和回执分别导出。可用 **导入** 重新打开请求 JSON 或其 params，最大 64 KiB。导入后使用新的预演编号。替换前可以取消，保留当前草稿。

页面只在浏览器允许时记住明确选择的语言。无效偏好回退英文，存储禁用仍可切换。页面不连接助手，关闭后不保留草稿。下载文件由浏览器管理。

## 在本机验证真实协议

解压 `LXClaspRosehip-Adapter.zip`，保持文件在同一文件夹。准备 Node.js 20 或更高版本，在解压目录打开终端。源码版请先进入 `adapter`。

1. 运行 `node client.cjs --lang zh-CN`。客户端将启动随附的独立 stdio 服务，先检查能力，再发出表单请求。
2. 按回车试用中文示例，输入 `fill`，然后逐行输入 `卡片`、`玫瑰红`、`2`、`true`。核对显示的答案，明确输入 `accept` 后才会提交。也可重新运行，输入 `decline` 或 `cancel` 直接查看对应回执。输入不合法或超过五分钟时重新运行。
3. 想用自己的表单，可在首次提示时粘贴下面这样的单行请求参数。输入 `fill`，再输入 `Olive` 和 `accept`。

```json
{"mode":"form","message":"Pick a color","requestedSchema":{"type":"object","properties":{"color":{"type":"string","title":"Color","maxLength":12}},"required":["color"]}}
```

末行应为 `{"action":"accept","content":{"color":"Olive"}}`。拒绝得到 `{"action":"decline"}`，取消得到 `{"action":"cancel"}`。如需转换已保存的多行 JSON，在 UTF-8 的 PowerShell 7 中运行 `Get-Content -Raw -Encoding utf8 ./form-request.json | node main.cjs check`，将输出单行粘贴到客户端首个提示处。

## 手动接入助手

在支持本地 stdio 服务的助手中添加名为 `LXClaspRosehip` 的服务，命令为 `node`。把解压后 `main.cjs` 的绝对路径作为单独参数。下面是常用配置格式，请替换路径，按助手要求填写。

```json
{"mcpServers":{"LXClaspRosehip":{"command":"node","args":["/path/to/adapter/main.cjs","--lang","zh-CN"]}}}
```

重新连接并查看 `tools/list`。把上面的参数对象或导出请求中的 `params` 交给 `check_form`，查看 `formSupported` 和校验后的参数。明确调用 `ask_form` 才会向支持表单的客户端发送 `elicitation/create`。客户端显示的样式由它决定。请先核对来源和字段。客户端可能保存或传输答复，请只用合成偏好。

[MCP 2025-11-25](https://modelcontextprotocol.io/specification/2025-11-25/client/elicitation) 使用 UTF-8 单行 JSON-RPC。初始化时声明 `capabilities.elicitation.form: {}` 或兼容的空 `elicitation` 对象，然后发送 `notifications/initialized`。缺失能力或只有 URL 能力时，检查工具仍可使用，可改用离线预演或终端客户端。服务不会代替助手开启能力。答复需使用嵌套请求的编号。未知或迟到的编号会被忽略，传输层中止会停止等待并取消嵌套请求。

## 命令与边界

- `node main.cjs` 启动服务后静默等待协议消息。`node main.cjs --lang zh-CN --help` 显示中文帮助。语言参数仅本次有效，默认英文，协议字段和用户数据保持原样。
- `node main.cjs sample | node main.cjs check` 校验示例。`node main.cjs words` 查看词表。`node main.cjs reply` 从标准输入接收 `{"request":...,"result":...}`，放入请求及回执的 result 对象后结束输入，校验已给出的决定。
- 仅支持 1–8 个扁平字段。问题最多 96 字符，名称最多 40 字符，键名是至多 32 位的英文词表字母组合，可用下划线分隔。文本 1–48 字符，单选 2–8 项且每项最多 24 字符，数字范围 −1000 至 1000，布尔值为 true 或 false。可选项留空时不返回该键。
- 仅限词表内的排版偏好。词表无法辨认所有误用。禁止填写身份、地址、密码、令牌、链接、支付或其他个人资料。不支持 URL、嵌套、多选、默认值、正则或富应用。
- 每行最多 64 KiB，同时最多 8 个等待中的请求，服务默认等待 60 秒。可用 `--timeout-ms` 指定 100–300000 毫秒。客户端错误和超时都不会被视为同意。
- 程序不联网、不写入历史或修改助手配置。终端客户端仅启动随附的 Node 服务。首版没有数据库，替换前保留导出的表单，卸载可移除文件夹和自行导出的文件。

## 源码与测试

解压 `LXClaspRosehip-Source.zip`，在源码根目录运行 `node build.cjs` 重建网页。运行 `node --test tests/core.cjs tests/adapter.cjs` 复测核心与协议。参阅[实测记录](docs/testing.md)和[权利说明](RIGHTS.md)。MIT © 2026 xytlx。
