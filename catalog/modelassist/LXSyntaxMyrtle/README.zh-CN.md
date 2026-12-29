# LXSyntaxMyrtle · 模型结构化回答验收

**0.1.1**  在离线网页按 **Alt + /**，输入按钮或输入框名称，按回车即可定位。不会自动执行操作。按 Esc 返回。 支持系统的减少动画设置。


将多条模型回答与同一份 JSON 模式对照，定位不合要求的字段。可以逐条修改、复验，分别导出通过与待修样本。[English](README.md)

## 日常使用

双击 **LXSyntaxMyrtle.html**，用桌面版 Chrome 或 Edge 打开。无需安装、启动服务、登录或联网。首次打开是英文，点右上角 **简体中文** 即时切换。只在本机记住手动选择。偏好无效时用英文，存储被禁用时仍可切换。切换不会翻译字段、数据或文件名。

1. 先试虚构的植物样本。选中第 02 条，点击下方问题，查看左侧规则和右侧原文。点击“修改回答”，把 `"shade"` 改为 `"medium"`，把字符串 `"7"` 改为数字 `7`，再点“重新验收”。点击“恢复原文”可撤销本条的修改。
2. 处理自己的数据时，先点“编辑模式”，粘贴 JSON Schema 对象或打开 UTF-8 文件，应用后再“导入回答”。默认替换整批，可选择追加。若单条回答本身是数组，请选择“单条回答”。批量 JSON 数组的每个元素视作一条回答。整份数组的语法必须正确。若存在格式损坏的原文，优先用 JSONL，一行一条，中间的空行也会作为一条失败记录。
3. 选择“待修正”，点击某条回答和问题，按路径查找具体字段。缺少字段时定位到上级对象。树形预览最多显示 300 个字段，每层数组展示一个代表性下标。原文预览围绕选中位置显示至多 500 行，可在编辑区查看全文。
4. “导出”可下载当前模式、整批验收报告、已通过回答数组、待修记录。待修记录含编号、当前文本和导入原文。仅在内存中处理，关闭前请导出。不会改写源文件。导出的报告可能含原始字段值，请检查后再分享。

## 可选命令行与助手接入

日常验收只用网页。需要自动化时，单独解压 **LXSyntaxMyrtle-Adapter.zip**，使用 Node.js 20 或更高版本，无需其他运行依赖。以下命令在解压目录中执行。若使用源码，先进入 `adapter` 目录。

Windows 命令提示符和支持输入重定向的终端可运行

```sh
node main.cjs --lang zh-CN --help
node main.cjs check --lang zh-CN < sample.json
```

PowerShell 可用 `Get-Content -Raw -Encoding utf8 sample.json | node main.cjs check --lang zh-CN`。使用中文内容时请确保管道采用 UTF-8。标准输入是一个 JSON 对象。以下内容与随附的 sample.json 等价。

```json
{"schema":{"type":"object","required":["score"],"properties":{"score":{"type":"integer","minimum":0,"maximum":10}},"additionalProperties":false},"replies":["{\"score\":8}","{\"score\":\"8\"}","{}"]}
```

`replies` 的每一项均为一条原始回答的**字符串**，可保留损坏的 JSON。命令行输出单份报告，完成验收退出码为 0，即使有回答不合格也如此。任务输入无效时退出码为 2。

在支持 MCP stdio 的客户端手动添加本地服务，命令填 `node`。第一项参数填实际解压位置的 `main.cjs` 绝对路径，带空格的路径仍作为一项。使用源码时路径指向 `adapter/main.cjs`。不要加入 `check`。若要中文，继续添加两个参数 `--lang` 和 `zh-CN`。客户端保存参数后，下次启动仍使用相同语言。无参数或语言无效时默认英文。网页偏好与服务参数彼此独立。

启动服务，在客户端选择 `validate_replies`，把上述对象作为工具参数。也可直接运行 `node main.cjs --lang zh-CN`，逐行输入以下消息。收到初始化响应后再发送通知，通知无需等待返回。

```jsonl
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"local-review","version":"1.0"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/list"}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"validate_replies","arguments":{"schema":{"type":"object","required":["score"],"properties":{"score":{"type":"integer","minimum":0,"maximum":10}},"additionalProperties":false},"replies":["{\"score\":8}","{\"score\":\"8\"}","{}"]}}}
```

最后一次调用的 `structuredContent` 中有 `total=3`、`passed=1`、`failed=2`。第 1 条通过，第 2 条 `/score` 类型错误，第 3 条缺少 `/score`。同一份报告也作为 JSON 文本放在 `content[0].text`。固定字段名、规则名、路径和用户内容保持原样，说明语言按启动参数切换。模式错误或参数内容无效会返回 `isError: true`，协议错误返回 JSON-RPC 错误。关闭标准输入即可停止服务。

服务不读取输入中指定的系统路径，不联网、不调用模型、不修改客户端设置。第三方助手可能自行发送输入或结果，请先核实客户端隐私设置。

## 范围与限制

- 仅检查已经生成的回答。通过不代表事实正确，也无法约束模型解码。采用 JSON Schema 2020-12 的对象模式子集。请显式声明 `type`，也可用 `["string","null"]` 等联合类型。对象规则只对对象生效。
- 支持 `properties`、`required`、布尔值 `additionalProperties`（默认允许）、对象模式 `items`、无重复值的 `enum`、`minLength`、`maxLength`、`minItems`、`maxItems`、`minProperties`、`maxProperties`、`minimum`、`maximum`、`exclusiveMinimum` 和 `exclusiveMaximum`。字符串长度按 Unicode 码点计算。允许字符串注释 `title`、`description`。根节点可选 `$schema` 仅接受 `https://json-schema.org/draft/2020-12/schema`。其他关键字、引用、正则、格式和组合规则都会阻止验收。
- 拒绝重复键、代码围栏、附带说明的非 JSON 文本。数字原文最多 128 字符，绝对值不超过 9,007,199,254,740,991，十进制有效值须能经 JavaScript 数字转换再还原。高精度编号请使用字符串。
- 每批 1–200 条，每条最多 65,536 个 UTF-16 单元，合计 524,288。网页批量输入含分隔符也受此限，文件最多 2 MiB。模式最多 32,768 单元，网页计入排版空白，适配器按紧凑形式计算。最多嵌套 32 层，单文档最多 40,000 个值，键名最长 192 单元，解析路径最长 1,024 单元。每批上限 1,000 个问题、250,000 次遍历计数，超限请拆批。命令行输入或单条协议消息最多 1 MiB。支持 MCP 2025-11-25。
- 编号、行、列从 1 开始。JSON Pointer 数组下标从 0 开始，根路径为空字符串。位置偏移以 UTF-16 计，从 0 开始，末端不含在区间内。过长的值预览会缩短。

## 源码和测试

解压 **LXSyntaxMyrtle-Source.zip**，在源码根目录用 `node build.cjs` 重建离线页。运行 `node --test tests/core.cjs` 和 `node --test tests/adapter.cjs`。桌面测试记录见 [docs/testing.md](docs/testing.md)。版本 0.1.1。移除时关闭网页，删除手动添加的客户端条目和解压文件即可。

[MIT 许可](LICENSE) · [权益说明](RIGHTS.md)
