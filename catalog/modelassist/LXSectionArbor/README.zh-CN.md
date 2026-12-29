# LXSectionArbor · 按标题切分检索资料

**0.1.1**  在离线网页按 **Alt + /**，输入按钮或输入框名称，按回车即可定位。不会自动执行操作。按 Esc 返回。 支持系统的减少动画设置。


按标题层级切分 Markdown 或结构化章节，保留每片所属章节、原文位置和重叠上下文。可逐片对照原文并导出 JSONL。全部切分和校验在本机完成。

[English](README.md) · 0.1.1 · [MIT](LICENSE)

## 日常使用

1. 双击 **LXSectionArbor.html**，用近期桌面版 Edge 或 Chrome 打开。无需安装或启动服务。首屏是虚构示例，点击右上角「简体中文」可切换界面。
2. 点「打开文件」选择 UTF-8 Markdown、文本或 JSON，也可点「粘贴文本」，输入后选择「切分文本」。调整上限、单位或重叠后自动重算。左侧目录跳到该节首片。「定位」在原文中高亮选段，复制按钮复制该片原文。
3. 原文还原校验通过后，点「导出 JSONL」。下载内容是整份文档，每行一个片段对象，包含当前视图之外的章节。请在浏览器下载列表查看。刷新或关闭前先保存原始资料。

程序首次使用英文，仅保存手动选择的 English 或简体中文。无效偏好回退英文，存储受限时当前标签页仍可切换。程序无需账号，不上传资料，不访问远程资源，不自动读取或改写文件。仅在点击时尝试写入剪贴板，受限时可手动选择复制。导出文件和剪贴板均含原文，请妥善保管。

## 标题和输入

- 支持 ATX 标题（1–6 个 # 后接空白或行尾）、单行下划线标题、反引号与波浪号围栏、缩进代码、常见列表和竖线表格。围栏未闭合时延续到文末。标题另起一节并保留在原文中。前言路径为空。重复标题按出现次序分配不同编号，跳级时归到最近的较浅标题。
- JSON 按原文顺序提供数组，例如 `[{"level":1,"title":"林地","text":"栎树\n"},{"level":2,"title":"样方","text":"冷杉"}]`。每条仅含整数层级 `level`（1–6）、非空白单行标题 `title`、非空正文 `text`。正文内部按字面保留。程序直接拼接各条正文，不插入分隔符，`record` 为从零开始的原数组索引。还原只覆盖正文，不还原 JSON 语法和标题元数据。
- 程序识别常用 Markdown 子集。复杂嵌套、多行下划线标题、HTML 与扩展语法建议用显式章节。无法从 PDF 猜测缺失的层级。功能范围不含摘要、全文搜索、重排、数据库、模型分词或用量估算。

## 上限、重叠和坐标

上限为 4–65,536 的整数，单位为 Unicode 码点（含换行）或 UTF-8 字节。重叠须为非负整数且小于上限。网页默认 320 字符、重叠 32；适配器默认 320 字符、重叠 0。两端输入和参数相同即可得到一致结果。

上限包含重复前缀，不计元数据。重叠只取同节上一片新增正文的末尾，为容纳完整块或单个码点可缩短。超限块在 `splitBlocks` 中标记，先按行拆，再尝试附近空白，最后按码点截断。组合字符、CRLF 换行对或代码行可能跨片。拆开的表格和围栏未必能独立渲染。

`path` 保存标题路径，`section` 和 `parent` 是文档内当前节和父节的唯一编号。`range.chars`、`range.bytes`、`range.utf16` 都含重叠，起点从零计且不含终点。`range.lines` 从第一行计，包含末行。界面序号从 1 开始，JSON 的 `index` 从 0 开始。预览会排版标题并收起首尾空白，请用定位或导出来核对逐字内容。

JavaScript 按索引顺序执行 `passages.map(p => p.text.slice(p.overlap.utf16)).join('')` 即可还原。程序在返回前自动与输入逐字核对。UTF-8 文件未经编辑时保留 BOM 和原换行，粘贴和编辑采用浏览器规范化的换行。网页单文件至多 1 MiB。正文至多 1 MiB、100,000 行、1,024 节、每个标题 256 个码点、4,096 片。超过限制请分批处理。拒绝空白文档、空字符和损坏的 Unicode。

## 接入助手

只有可选的 **LXSectionArbor-Adapter.zip** 需要 Node.js 20+。完整解压，在客户端手动新增本地 stdio 服务。若客户端使用下列格式，把占位符换成解压后 `main.cjs` 的绝对路径。JSON 中可用正斜杠或转义反斜杠。

```json
{
  "mcpServers": {
    "section-arbor": {
      "command": "node",
      "args": ["<absolute-path-to-extracted-main.cjs>"]
    }
  }
}
```

源码根目录用 `node adapter/main.cjs`，适配器解压目录用 `node main.cjs`。添加 `--lang zh-CN` 切换工具说明和报错语言。默认英文，无效值回退英文。与网页偏好独立，不写本机配置。协议字段和用户原文不变。`--help` 显示帮助，`--split` 从标准输入读取一个 JSON 参数对象，输入结束后输出完整 JSON。

适配器只使用调用方显式传入的内容，不接收文件路径参数，不执行文档指令，不自动配置客户端，不联网。助手可能另行保存或发送原文，请先核对客户端设置。

逐行发送以下 UTF-8 请求。第一行收到回复后再发初始化完成通知。

```jsonl
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"demo","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/list"}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"split_document","arguments":{"markdown":"# A\nOak\n## B\nFir","limit":16}}}
{"jsonrpc":"2.0","id":4,"method":"tools/call","params":{"name":"read_passage","arguments":{"markdown":"# A\nOak\n## B\nFir","limit":16,"index":1}}}
```

请求 3 的 `result.structuredContent.count` 应为 2，`verified` 为真。请求 4 仅返回第二片，`path` 为 ["A","B"]，`text` 为 "## B\nFir"，`range.chars` 为 [8,16)。也可解析 `result.content[0].text`。服务无跨调用文档缓存，按索引读取须重传相同输入和参数。请求单行最多 6 MiB，结果对象在附加文本副本前最多 8 MiB。较长结果请逐片读取。详见[适配器说明](adapter/README.md)。

## 源码和验证

解压 **LXSectionArbor-Source.zip** 后进入项目目录。运行 `node build.cjs` 可仅用 Node 内建模块重建相同的 HTML。运行 `node --test tests/core.cjs tests/adapter.cjs` 复测。浏览器测试另需测试环境。详见[实测记录](docs/testing.md)和[权益说明](RIGHTS.md)。本版为首版，无迁移步骤。后续更换版本时可将旧文件单独保留。
