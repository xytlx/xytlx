# LXSchemaBelfry · 本地规范引用追踪

**0.1.1**  在离线网页按 **Alt + /**，输入按钮或输入框名称，按回车即可定位。不会自动执行操作。按 Esc 返回。 支持系统的减少动画设置。


沿 JSON Schema 和 OpenAPI JSON 文档里的引用逐步跳转，定位缺少的文件、指针或锚点，分清递归和版本变化。

[English](README.md) · [测试记录](docs/testing.md) · [许可](LICENSE)

## 日常使用

双击 **LXSchemaBelfry.html** 即可在现代桌面浏览器里使用，无需安装、登录、启动服务器或准备 Node.js。首次打开默认英文。右上角点击“简体中文”立即切换，保留输入、筛选和位置。只在本机记住手动选择，偏好无效时回到英文，禁用存储时切换仅在当前会话有效。

1. 首屏是四份示例文档。点击“跟随引用”，再选 district，可看到缺少的锚点和同一资源中可用的锚点。点击上方路径回退。
2. 用“添加文件”多选 UTF-8 JSON，或用“粘贴 JSON”逐份命名录入。首批真实数据替换示例。文件选择器只给出文件名，跨文件夹时请手动命名，例如 `models/city.json`。铅笔按钮仅编辑内存副本。
3. 选择文档及引用，右侧可查看来源、目标和版本。全局检查可筛选断链、递归、版本变化、其他提示以及声明。
4. “导出报告”下载全部引用、声明、提示和待办的 JSON。报告不含源文档备份，请保留原件，关闭标签页前另行复制需要的编辑结果。仅点击复制时尝试写入剪贴板。网页不联网，分享前请检查文件名、指针和 URI。

## 接入助手

仅在需要助手调用时解压 **LXSchemaBelfry-Adapter.zip**，将其中各文件放在一起。准备 Node.js 20 或更新版本，无需安装 npm 包。在兼容 MCP 2025-11-25 的客户端手动添加本地 stdio 服务。命令填 `node`，第一个参数填解压后 `main.cjs` 的绝对路径。若要中文说明和待办建议，再追加两个参数 `--lang`、`zh-CN`。服务默认英文，与网页偏好相互独立。字段、状态码及输入数据不随语言变化。

源码目录运行 `node adapter/main.cjs`，独立解压目录运行 `node main.cjs`。追加 `--help` 可查看用法。直接启动后会等待标准输入，以下每行是一条消息，收到初始化响应再发送第二行。

```json
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"demo","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/list"}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"trace_schema","arguments":{"documents":[{"name":"a.json","content":{"$ref":"b.json#City"}},{"name":"b.json","content":{"$defs":{"city":{"$anchor":"City","$ref":"lost.json"}}}}],"target":"a.json#"}}}
```

最后一条响应的 `result.structuredContent` 及文本 JSON 给出相同结果。第一跳 `links[0].to` 为 `b.json#/$defs/city`。第二跳找不到 lost.json，`links[1].status` 为 `missing`，`via` 为 0，表示上一跳是第 0 条引用。待办有一条，提示补文档或检查基准 URI。

每次请求都要显式传入文档内容。省略 `target` 扫描全部。传入文件名、指针或锚点组成的目标时，按引用进入定义区，也可直接指定某个定义为起点。每个节点只记录首次到达路径。声明、自定义元规范和重复标识保留全局信息。服务不会读取引用指向的磁盘路径、联网、修改配置或保存文档。请留意所选客户端自身的日志和模型传输设置。

## 范围与限制

- 支持局部片段、相对文件、嵌套 `$id`、JSON Pointer 转义、百分号编码和命名锚点。文档名称大小写敏感且须唯一，最多 240 字符，用正斜杠分隔，不含空段、点段、冒号、问号、井号和反斜杠。引用可以在虚拟根目录范围内使用 `..`。HTTP(S) 标识仅能命中显式提供的资源。
- 静态引用图包含结构子节点，定义目录不算隐式调用。递归仅作提示。跨版本显示两端声明，不能据此直接判断不兼容。
- 适用于常见 JSON Schema 和 OpenAPI 3.x JSON 结构。常见示例和字面值区域会跳过。自定义词汇、旧草案特例、非常规对象和旧式标识需人工核对。不解析 YAML，不求值动态作用域，不做完整验证、合并或转换。重复 JSON 键和数字遵循 JavaScript 解析规则。
- 最多 64 份文档，序列化文档数组上限 1 MiB。最多 96 层、30,000 个节点，引用、提示、声明各 1,024 条，单个索引路径或引用最多 2,048 字符。单批选取的原文件合计不超过 1 MiB。MCP 单行不超过 2 MiB。网页保留 64 步导航，最多建议 8 个锚点，代码预览最多 80 行或 8,000 字符，复制取得完整格式化节点。

## 复测与停用

解压 **LXSchemaBelfry-Source.zip**，在源码根目录运行 `node build.cjs` 重建网页，运行 `node --test tests/core.cjs tests/adapter.cjs` 复测核心逻辑及真实服务进程。浏览器复测另需 Playwright。可用 **SHA256SUMS.txt** 核对文件。停用时关闭网页或停止客户端启动的进程，移除自行添加的配置即可。
