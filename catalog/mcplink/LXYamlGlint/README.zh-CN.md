# LXYamlGlint｜配置数据双向转换

离线转换 YAML 子集和 JSON。可以检查编号是否仍是字符串，定位会丢失的注释，以及让转换中止的错误。每次成功转换都重新解析结果，核对结构、类型和值。

[English](README.md) · [实测记录](docs/testing.md) · [许可](LICENSE)

## 日常使用

双击 **LXYamlGlint.html**，用启用 JavaScript 的现代桌面浏览器打开。网页独立运行，无需安装、登录、终端或服务器。首次打开为英文，点击右上角 **简体中文** 即可切换。

1. 在左侧选择输入格式，粘贴正文替换示例，也可以点 **打开文件**。请选用 UTF-8 文件，.json、.yaml、.yml 会按扩展名选择格式。
2. 右侧自动转换。在 **类型路径** 或 **转换提示** 中点击一行可定位原文。出现错误时直接修改，修正后会重新转换。
3. 点 **复制** 或 **保存**。若浏览器拒绝剪贴板权限，请手动复制已选中的文本。中间的箭头会将结果作为新的输入。清空、替换实际输入或用结果换向前会确认。可用 **恢复原文** 找回上一次替换的内容，再次编辑或替换后失效。

网页只记住手动选择的语言。偏好无效时回到英文，存储不可用时仍可在当前标签页切换。程序不保存文档，刷新或关闭前请先保存。只读取主动选中的文件，复制时才请求写剪贴板，保存使用浏览器下载，不联网、不统计。切换语言不翻译输入、文件名、字段或结果。

## 接入助手（可选）

解压 **LXYamlGlint-Adapter.zip**，保持文件在同一文件夹。需要 Node.js 20 或更高版本。在支持 MCP stdio 2025-11-25 的客户端手动添加本机服务，命令填 `node`，第一个参数填解压后 `main.cjs` 的绝对路径。默认英文。需要中文工具描述和提示时，再添加 `--lang` 与 `zh-CN` 两个参数，由客户端保留。网页和助手的语言设置各自独立。程序不改客户端配置，不读取传入的文件路径或网址，不执行输入内容。客户端可能将数据传给远程模型，请先移除敏感信息。

在源码根目录执行 `node adapter/main.cjs`，或在解压后的适配器目录执行 `node main.cjs`。启动后等待标准输入属于正常行为。以下是可逐行发送的完整示例，每个 JSON 对象后都要换行。

```jsonl
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"example","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/list"}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"convert_config","arguments":{"from":"yaml","text":"id: \"007\"\nenabled: false # test"}}}
```

最后一条响应的 `result.structuredContent.verified` 应为 `true`，`output` 解析为 `{"id":"007","enabled":false}`。`$.id` 是字符串，`$.enabled` 是布尔值。`warnings` 提示引号保留文本及注释会丢失。先查看提示再使用结果。`content[0].text` 也包含同一份 JSON 报告。反向转换时将 `from` 改为 `json`，`text` 填 JSON 文本。

单次命令行转换可在 PowerShell 运行 `'enabled: false' | node adapter/main.cjs --from yaml --lang zh-CN`。输入 JSON 时用 `--from json`。命令行与 MCP 返回包含提示、结果、类型和校验标记的报告，网页导出只含转换后的文档。机器字段名始终保持原样。详见[适配器说明](adapter/README.md)。

## 数据范围与限制

- 只处理单份文档。YAML 从第一列开始，用空格对齐同级映射、列表与列表内对象，子层增加缩进。空值写 `null`。行内数组和对象须使用单行严格 JSON。选择 JSON 输入时可以跨行。
- 不带引号的键以字母或下划线开头，可继续使用字母、组合标记、数字、下划线、点、连字符。其他字符串键请加引号。支持普通文本、单引号内连续两个单引号、双引号内 JSON 转义及 `|`、`>` 多行块。多行块可带 `+` 或 `-`，不接受显式缩进数字。
- 使用小写 `true`、`false`、`null` 和 JSON 数字。日期、前导零、旧版布尔词及看似数字的标识符请加引号。不接受歧义写法、标签、锚点、别名、指令、YAML 制表符、文档标记、重复键或 `<<`、`__proto__`、`prototype`、`constructor` 键。
- 使用双精度浮点数。负零、非有限数、绝对值超过 9,007,199,254,740,991 或转写时十进制有效值改变的数字会被拒绝。精确编号和有意义的末尾零请保留为字符串。
- 注释会丢失。排版、引号、块样式、行尾、部分数字写法和键顺序可能变化。请保留原文。回读只核对子集内的结构和值，无法证明目标应用会接受配置。
- 输入和输出各限 65,536 个 UTF-16 单元。根节点从第 0 层开始，向下最多 32 层，最多 2,000 个节点、2,000 条提示。路径每条限 1,024 个 UTF-16 单元，合计 131,072 个。行列从 1 开始，列按 UTF-16 计算。MCP 每行在 LF 前最多 512 KiB。

## 源码与测试

解压 **LXYamlGlint-Source.zip**，进入项目目录后执行 `node build.cjs` 即可重建同字节网页。用 `node --test tests/core.cjs tests/adapter.cjs` 重测。浏览器测试见[实测记录](docs/testing.md)。**SHA256SUMS.txt** 覆盖网页和两个压缩包。0.1.0 采用 [MIT 许可](LICENSE)。
