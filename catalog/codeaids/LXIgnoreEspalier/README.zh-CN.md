# LXIgnoreEspalier｜忽略规则逐条追踪

**0.1.1**  在离线网页按 **Alt + /**，输入按钮或输入框名称，按回车即可定位。不会自动执行操作。按 Esc 返回。 支持系统的减少动画设置。


查出哪个 .gitignore 的哪一行挡住文件，逐层查看匹配原因，预演停用、修改或追加例外会影响哪些路径。0.1.1 · [English](README.md)

## 日常使用

直接双击 **LXIgnoreEspalier.html**，用桌面版 Edge 或 Chrome 打开。离线可用，无需安装、账号、Node 或 Git。

1. 首次为英文，右上角点「简体中文」。样例已经选中 harvest.csv，可直接点「预演例外」看结果。换成自己的数据时，点「编辑输入 → 从空白开始」。
2. 每行粘贴一条相对路径。右侧填 .gitignore 的文本，子目录规则用「添加层级」另填，例如 src/.gitignore。点「追踪路径」。
3. 在树中选择路径。右侧点击规则可改一行，用开关可临时停用。查看可见性变化后，可还原修改或复制例外。再次编辑输入并追踪会把当前草稿作为新的对照基准。

只在本机记住明确选择的语言。偏好无效或无法读取时用英文，存储受限时仍可在本次切换。输入和路径保持原样。刷新会丢失当前工作，必要时先「导出 JSON」。报告包含输入、临时修改、命中链和所选路径的例外建议，请妥善保管。浏览器禁止剪贴板时可手动选择复制。网页不会读取所列文件或写回规则。

## 接入助手

网页可独立使用。需要让助手直接调用时，解压 **LXIgnoreEspalier-Adapter.zip**，保留所有文件，使用 Node.js 20 或更新版本。先在解压目录运行 `node main.cjs --lang zh-CN --demo` 查看样例。

在支持本地 MCP stdio 的客户端中手动新增服务，名称填 LXIgnoreEspalier，命令填 `node`，第一个参数是解压后 main.cjs 的绝对路径。下面是单个服务条目的示意，按客户端格式填写并替换占位路径。

```json
{"command":"node","args":["/absolute/path/to/main.cjs"]}
```

源码目录中启动命令为 `node adapter/main.cjs`，解压适配器后为 `node main.cjs`。启动后等待协议消息，不打印欢迎语。服务每次启动默认使用英文，显式增加两个参数 `--lang` 和 `zh-CN` 可让工具说明、原因与错误使用中文。网页偏好不会传入服务。协议键名、规则和路径始终保持原样。

服务使用 MCP 2025-11-25，一行一条 UTF-8 JSON-RPC。完成 initialize 和 notifications/initialized 后，可用 tools/list 发现工具，再发以下请求。

```json
{"jsonrpc":"2.0","id":2,"method":"tools/call","params":{"name":"trace_ignore","arguments":{"files":[{"file":".gitignore","text":"cache/\n!cache/index.txt"}],"paths":["cache/index.txt","cache/old.txt"],"target":"cache/index.txt"}}}
```

第一条路径的 blockedBy 是 cache/，根文件第 1 行决定忽略，第 2 行例外无法生效。proposal.additions 给出依次追加的三行。预演后仅 cache/index.txt 可见，cache/old.txt 仍被忽略。

```gitignore
!/cache/
/cache/*
!/cache/index.txt
```

只用命令行时，把下方参数对象保存为 UTF-8 的 request.json。命令中的输入重定向适用于 cmd 或 bash。PowerShell 可使用 `Get-Content -Raw -Encoding UTF8 request.json | node main.cjs --trace` 并确保管道输出为 UTF-8。

```json
{"files":[{"file":".gitignore","text":"cache/\n!cache/index.txt"}],"paths":["cache/index.txt","cache/old.txt"],"target":"cache/index.txt"}
```

```sh
node main.cjs --help
node main.cjs --demo
node main.cjs --lang zh-CN --demo
node main.cjs --trace < request.json
```

在参数中增加 `"edits":[{"file":".gitignore","line":1,"text":"cache/*"}]` 即可预演单行替换。行号从 1 开始，空字符串停用一行。results 给出当前诊断，changes 只列出可见性发生变化的路径。target 必须来自所给清单，可省略。目标已可见或未指定时 proposal 为空，其他情况下建议以临时修改后的规则为基础。

## 范围与隐私

- 只处理显式给出的文本，不扫描仓库、联网、修改配置或执行外部命令。助手客户端可能另行记录或转发输入，请只提供可分享的路径与规则。
- 区分大小写，假定路径未被跟踪。支持 /、**、*、?、ASCII 字符集与区间、转义、注释、尾空格、目录限定、跨层覆盖和 ! 例外。通配符按 UTF-8 字节匹配。不支持 POSIX 命名字符类或非 ASCII 区间。遇到不支持的语法会提示文件和行号。
- 使用 1–120 条不重复的相对路径，每条最多 240 个 UTF-16 码元、20 层。目录末尾加 /。拒绝绝对路径、反斜杠、冒号、控制字符、. 和 .. 路径段及 .git 目录。
- 可给 1–16 份规则文件，每份最多 48,000 个码元，总计最多 240 行，每行最多 512 个码元。适配器每次请求上限为 256 KiB。匹配或计算量超限时分批处理。
- 不检查 Git 索引、全局排除、符号链接、文件内容、编辑器搜索、格式化器行为或助手指令继承。预演只覆盖所给文本。若父目录被排除，会先放行必要的目录，再排除其他子项。目录目标仍保持子项排除。实际应用前请核对未提供的其他层级。

## 构建与测试

解压 **LXIgnoreEspalier-Source.zip**，进入内层目录，运行 `node build.cjs` 重建单文件页面。已有 Git 时运行 `node --test tests/core.cjs tests/adapter.cjs`。浏览器测试另用 Playwright 和已安装浏览器。详见[测试记录](docs/testing.md)。发行目录的 SHA256SUMS.txt 可用来核对文件。保留各版本独立目录，回退时打开旧网页并将客户端指回旧适配器即可。

[MIT 许可](LICENSE) · [权益与兼容说明](RIGHTS.md) · © 2026 xytlx
