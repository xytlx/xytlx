# LXCommentLacuna｜保留注释的助手配置编辑器

**0.1.1**  在离线网页按 **Alt + /**，输入按钮或输入框名称，按回车即可定位。不会自动执行操作。按 Esc 返回。 支持系统的减少动画设置。


按路径修改一个设置，保留原注释、行尾和排版。另存一份标准 JSON，给不支持注释的工具使用。[English](README.md)

## 日常使用

1. 用桌面 Chrome 或 Edge 双击打开 **LXCommentLacuna.html**，无需安装、联网或启动服务。初次为英文，右上角点“简体中文”。首屏是合成示例，可先点 `timeout`，输入 `90` 后回车。
2. 点“打开文件”选择自己的 UTF-8 副本，或直接编辑原文。点选路径，也可以填写路径并回车定位。新值例如 `"fast"`、`false`、`42` 或 `null`，点“应用修改”。直接改动原文前可撤销最近一次路径修改。尚未应用的新值需先应用或放弃。
3. “另存 JSONC”下载当前原文的编辑副本，也可保存未写完的草稿。“另存 JSON”下载通过语法检查的标准副本，使用两空格缩进和 LF，去掉 BOM、注释及尾逗号。到浏览器下载列表核对两份文件。要保留注释，请务必保留 JSONC。

中间分隔条可拖动或用左右方向键调节，双击复位。左栏显示前 200 个匹配项，可搜索键名或值。长文档关闭语法高亮。语法错误时结果清空，点“定位错误”修复原文。

## 隐私与限制

网页只读取主动输入或选取的文件，不自动保存文档或写回原件。仅在本机记住明确选择的语言。偏好无效时回退英文，存储被禁用时仍可在当前页面切换。浏览器可能限制本地网页复制，此时按提示手动复制。粘贴可能统一换行符，若需精确保留行尾，请打开文件、按路径修改后另存 JSONC。

支持 JSON、行注释、非嵌套块注释、尾逗号及文件头 BOM。键名必须有双引号。拒绝解码后重复的键、未配对代理字符、未闭合注释和超出 JavaScript 有限数值范围的数字。保留大整数等数字的原始写法，下游软件仍可能舍入。

原文和修改后文本各限 262,144 个 UTF-16 单元，根以下最多 64 层，最多 10,000 个值（含容器），路径限 4,096 个单元。普通路径用 `$.agent.timeout`，数组用 `$.tools[0]`，带点键和中文键用 `$["a.b"]`、`$["中文"]`，根标量用 `$`。路径操作只改已有标量。只检查语法，不校验特定助手的字段含义，不做配置迁移。

## 可选的助手接入

解压 **LXCommentLacuna-Adapter.zip** 并把文件放在一起。需要本机 Node.js 20+。在客户端手动新增本地 stdio 服务，命令填写 `node`，第一个参数单独填写解压后 `main.cjs` 的绝对路径。客户端必须能找到 Node。需要中文工具说明和错误提示时，再加两个独立参数 `--lang`、`zh-CN`。未指定或无效时用英文。服务不写偏好文件，与网页语言互相独立。

解压目录内运行 `node main.cjs --help --lang zh-CN` 查看帮助。直接运行 `node main.cjs` 会等待标准输入。每行一个 UTF-8 JSON-RPC 消息，以 LF 结尾，每行最多 2 MiB。只支持协议 `2025-11-25`，请等初始化响应后再继续。支持 `ping`、`tools/list` 和 `tools/call`。

- `jsonc_convert` 只传字符串 `text`，返回标准 JSON 文本和注释数。
- `jsonc_edit` 传三个字符串 `text`、`path`、`replacement`。新值是单个 JSON 标量的原文，不能在外面加空白或注释。字符串值需要保留其双引号。
- 结果同时包含文本和结构化数据。原文改动范围以 UTF-16 单元从零计数，含起点、不含终点。配置无效会收到 `isError`，请求格式错误会得到协议错误。各请求相互独立。
- 此服务不联网，不扫描、读取或改写任何配置文件，也不执行传入指令。助手客户端可能将内容传给外部模型，请先删去敏感信息。

以下是可复核的合成请求。先发送第一行并等待初始化响应，再逐行发送后两行。

```jsonl
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"example","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/call","params":{"name":"jsonc_edit","arguments":{"text":"{/* note */\"a.b\":[1,],}","path":"$[\"a.b\"][0]","replacement":"42"}}}
```

第 2 号请求返回的 `result.structuredContent` 为

```json
{"jsonc":"{/* note */\"a.b\":[42,],}","json":"{\n  \"a.b\": [\n    42\n  ]\n}","comments":1,"change":{"path":"$[\"a.b\"][0]","start":18,"end":19,"before":"1","after":"42"}}
```

## 源码及复验

**LXCommentLacuna-Source.zip** 含源码、测试与单文件成品。在解压后的源码根目录执行 `node adapter/main.cjs` 可启动服务。`node build.cjs` 重建同名网页。构建与 Node 测试只需 Node.js 20+ 内建模块。浏览器测试另需可用的 Playwright 及对应浏览器，请替换为实际文件绝对路径。

```sh
node build.cjs
node --test tests/core.cjs
node --test tests/adapter.cjs
node tests/browser.cjs "/absolute/path/LXCommentLacuna.html" chrome
node tests/browser.cjs "/absolute/path/LXCommentLacuna.html" msedge
```

0.1.1 为首版。可用 **SHA256SUMS.txt** 核对文件。回退时改用原始副本，移除客户端中的服务条目即可断开。详见[测试记录](docs/testing.md)、[权利说明](RIGHTS.md)和 [MIT 许可](LICENSE)。
