# LXToolGannet · MCP 工具按需检索

**0.1.1**  在离线网页按 **Alt + /**，输入按钮或输入框名称，按回车即可定位。不会自动执行操作。按 Esc 返回。 支持系统的减少动画设置。


把多份工具清单合成离线索引，核对漏页与重名，再把挑出的定义提供给助手。[English](README.md)

## 日常使用

1. 双击 **LXToolGannet.html**，用桌面浏览器打开。无需安装、登录或运行服务。首次默认英文，右上角点 **简体中文**。浏览器允许时仅记住明确选择的语言，偏好无效时回到英文。切换不会翻译原始数据。
2. 首屏有 4 个合成来源、24 个示例工具。按 **/** 搜索 `search`，点函数签名展开或复制 JSON。剪贴板不可用时，使用系统复制快捷键。点加号跨来源选择，按 **导出所选定义** 下载 `selection.json`。**导出完整目录** 会包含隐藏在筛选之外的全部工具。
3. 选择 **导入 JSON**，一次选中所有相关文件，也可粘贴内容。针对缺少来源的原始响应，补填统一来源名。勾选追加可加入新来源。导入失败时原目录不变。点 **跨来源重名** 可对照同名项。**加载示例** 可恢复演示。
4. 刷新、关闭或替换前先导出。清单和选择只保留在当前页面。导入工具不执行其中的命令。

## 准备目录

可以直接导入 [sample.json](adapter/sample.json)，也可以粘贴下例。

```json
{
  "pages": [
    {"source":"Desk","tools":[],"nextCursor":"p2"},
    {"source":"Desk","cursor":"p2","result":{"tools":[
      {"name":"find","description":"Locate a record","inputSchema":{"type":"object","properties":{"term":{"type":"string"}},"required":["term"]}}
    ]}},
    {"source":"Map","tools":[
      {"name":"find","description":"Search places","inputSchema":{"type":"object","properties":{"region":{"type":"string"}}}}
    ]}
  ]
}
```

支持单页、页面数组或 `pages` 包装。每页须有来源 `source` 和 `tools` 数组，也可以把 `tools` 放在 `result` 内。首页省略 `cursor`，后续每页最外层的 `cursor` 填请求该页时使用的值，与上一页 `nextCursor` 完全相同。末页省略 `nextCursor`。可乱序，但请在一次导入中提供完整链。文件及命令行服务要求明确来源。网页可为缺少来源的页面统一补填。

同来源游标重复、工具重名、缺页、成环或存在孤页时，按提示修正后重试。每份工具需要名称和 `inputSchema.type` 为 `object` 的输入结构，描述可省略或使用字符串。导出按来源合成单页，保留工具对象和内部元数据，移除传输外壳与原始分页。若需复查游标，请保留原始文件。

## 命令行与接入助手

仅接入助手或使用命令行时需要 **LXToolGannet-Adapter.zip** 和 Node.js 20 或更高版本。将适配器完整解压，在解压目录打开终端。使用源码时先执行 `cd adapter`。

```sh
node main.cjs --help
node main.cjs --source sample.json check
node main.cjs --source sample.json search record
node main.cjs --source sample.json get Desk find
node main.cjs --lang zh-CN --help
```

样例检查应返回 `{"count":2,"sources":2,"pages":3,"shared":1}`。命令行 `search` 后可依次跟查询词、准确来源、数字偏移量。含空格时加引号，跳过中间参数时填 `""`。使用子命令时省略文件参数会从标准输入读取 UTF-8 目录。

在支持 MCP 的客户端中手动添加 **stdio** 服务。命令填 `node`，以下三个参数分别填写。将占位文字替换为本机绝对路径。第一次可把目录文件改成随包的 `sample.json`。

```json
{"command":"node","args":["<main.cjs 的绝对路径>","--source","<selection.json 的绝对路径>"]}
```

网页与服务互相独立。导出新文件后更新参数并重启。文件模式仅读取指定本地常规 JSON 文件一次，拒绝链接、UNC 路径和网址，仅公开检索与读取定义两个工具。请放在可信本地磁盘，映射盘或同步目录可能通过其他软件传输内容。

如需手动测试，执行 `node main.cjs --source sample.json`。等待输入属于正常行为。逐行发送以下内容，初始化成功后再发第二行，关闭标准输入结束。

```jsonl
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"demo","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/list","params":{}}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"search_tools","arguments":{"query":"record"}}}
{"jsonrpc":"2.0","id":4,"method":"tools/call","params":{"name":"get_definition","arguments":{"source":"Desk","name":"find"}}}
```

第 3 号响应的 `result.content[0].text` 是以下 JSON 文本。

```json
{"total":1,"items":[{"source":"Desk","name":"find","description":"Locate a record","shared":true}],"nextOffset":null}
```

第 4 号响应含来源和完整 `definition`，其中 `term` 为必填项。搜索词按空白拆分，须全部命中名称、来源或描述，不区分大小写。可选 `name` 做局部匹配，`source` 精确匹配。沿用筛选条件，把 `nextOffset` 作为下次的 `offset`，直到返回 null。获取单份定义时来源与名称均区分大小写。

临时索引模式执行 `node main.cjs`，源码根目录执行 `node adapter/main.cjs`。发送前两行握手后、检索之前，发送下面这一行。成功时替换本次会话索引，失败保留上次结果。工具参数不接受文件路径。

```jsonl
{"jsonrpc":"2.0","id":5,"method":"tools/call","params":{"name":"index_catalog","arguments":{"catalog":{"pages":[{"source":"Desk","tools":[{"name":"find","description":"Locate a record","inputSchema":{"type":"object"}}]}]}}}}
```

网页语言设置与命令行独立。子命令前或服务参数中加入 `--lang zh-CN` 可使用中文帮助、错误和工具说明。默认或无效值使用英文，协议字段和原始数据不翻译。支持 MCP 2025-11-25 stdio，JSON-RPC 2.0 每行一条，涵盖初始化、ping、工具发现和调用。使用前检查协议错误及 `isError`。

## 限制与隐私

- 仅检索静态快照。不会连接原服务器、执行工具、修改客户端或改变延迟加载行为。源工具更新后需重新导入。客户端本身需支持调用 MCP。
- 定义及描述均为外部数据。请先移除敏感信息并确认分享权限。所接入的客户端可取回所提供目录里的任意定义，建议仅导出必要部分。网页和适配器均不联网、不做遥测或后台保存。助手、剪贴板、浏览器与下载目录各有独立隐私设置。
- 单份目录或包含外壳的完整协议输入行最多 4 MiB，最多 128 个来源、1,024 页、10,000 个工具，压紧后单个定义最多 64 KiB，嵌套深度最多 48 层。来源名 1–80 个字符，工具名 1–128，游标 1–2,048。长度按 JavaScript 字符串单元计。请使用唯一 JSON 键和安全整数，数值精度遵循 JavaScript。仅检查基本结构与分页，不做 JSON Schema 全量验证或引用解析。
- 查询最多 256 个字符，摘要描述最多 160 个字符。协议默认每次返回 10 条，最多 20 条摘要或单份完整定义，输出行上限 160 KiB。网页每页 12 条。

## 复测与回退

按 **SHA256SUMS.txt** 核对附件。**LXToolGannet-Source.zip** 解压后在根目录运行 `node build.cjs` 重建网页，再执行 `node --test tests/core.cjs` 和 `node --test tests/adapter.cjs`。详见[测试记录](docs/testing.md)。0.1.1 为首版。保留原始快照，停用时结束进程并移除客户端条目，可重新导入旧快照。[MIT 许可](LICENSE) · [权利说明](RIGHTS.md)
