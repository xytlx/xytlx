# LXMergeKestrel 0.1.1 · 三方合并冲突工作台

**0.1.1**  在离线网页按 **Alt + /**，输入按钮或输入框名称，按回车即可定位。不会自动执行操作。按 Esc 返回。 支持系统的减少动画设置。


把带有冲突标记的文件分块对照，保留需要的修改，下载合并后的副本。日常处理文本时，双击网页即可。

[English](README.md) · [测试记录](docs/testing.md) · [MIT 许可](LICENSE)

## 日常使用

1. 双击 **LXMergeKestrel.html**，用新版桌面 Chrome 或 Edge 打开。首次为英文，点击右上角「简体中文」可切换。网页离线工作，只在本机记住主动选择的语言。偏好异常或无法读取时默认英文。
2. 首屏是标明来源的三块示例。点「打开文件」选择自己的 UTF-8 文件，或用「粘贴文本」输入。粘贴会把换行统一为 LF，保留原行尾请直接打开文件。
3. 按编号或 Alt + 左右键切换，左为我方，中为基线，右为对方。缺基线时只对照两侧。行号来自带标记的原文，正负号表示变化。若单侧与基线行数组合超过 200,000 对，显示会退回按位置对齐。对齐只影响显示。
4. 选择一侧，或按箭头顺序拼接两侧。拼接可能保留重复行。编辑区初始显示我方供参考，修改后点击「应用编辑」或按 Ctrl + Enter。留空可删除整块。「撤销」先放弃当前草稿，再撤销最近的决定，最多保留 100 次。
5. 「保存选择」会下载含来源摘要、决定和手改内容的 JSON，可保留部分进度。先应用或放弃草稿。下次重新打开完全相同的原文后「载入选择」。换行变化也会导致摘要不匹配。摘要只检查原文一致性，无法验证选择文件是谁制作的。
6. 全部解决后「预览全文」，再「导出结果」。浏览器下载目录中会有新的 `.merged.txt` 副本。请检查后再自行使用。网页只读取主动选择的文件，不联网、不执行 Git、不改写原文件。未保存工作会随关闭页面丢失。

## 接入助手或使用命令行

网页可以独立使用。只有希望助手调用或在终端处理时才需要 Node.js 20 及以上。解压 **LXMergeKestrel-Adapter.zip**，保留全部文件。在解压目录打开终端，运行 `node main.cjs --help --lang zh-CN`。在源码根目录则使用 `node adapter/main.cjs`。无需安装依赖。

1. 在支持本地 stdio 的 MCP 客户端添加服务器，名称可填 `merge-kestrel`，命令填 `node`，第一个参数填解压后 `main.cjs` 的绝对路径。支持以下结构的客户端可参考示例，把占位符替换为实际路径，JSON 中反斜杠需转义。重连后确认出现两个工具。停用时删除该条配置并关闭对应进程。
2. 先用 `inspect_conflicts` 解析原文，再把相同的 `text`、返回的 `version`、`sourceId` 和逐块选择 `choices` 交给 `merge_conflicts`。编号从 1 开始。每块只能选一次，可用 `ours`、`theirs`、`ours-first`、`theirs-first` 或 `manual`。仅手改多带一个字段，如 `{"id":1,"choice":"manual","text":"violet"}`。空字符串移除整块。完整的网页选择文件只需补入相同的原文 `text` 即可调用。版本或原文有变化时请重新解析。
3. 终端也可单独运行 `node main.cjs inspect`，从标准输入读取完整的 UTF-8 冲突原文，输入结束后输出 JSON。运行 `node main.cjs merge` 时，标准输入只给最后一个请求中的 `arguments` 对象，输出为合并纯文本。失败时错误发往标准错误流且退出码非零。程序不接受文件路径参数。
4. 命令行和 MCP 默认英文，追加 `--lang zh-CN` 改变本次帮助、说明和报错，不改变协议字段、文件内容或网页偏好。适配器不联网、不落盘。助手客户端可能记录内容或发给远端模型，请自行核对配置，避免提交敏感代码。

```json
{
  "mcpServers": {
    "merge-kestrel": {
      "command": "node",
      "args": ["<absolute path to main.cjs>", "--lang", "zh-CN"]
    }
  }
}
```

在终端运行 `node main.cjs` 后会静默等待。逐行输入以下消息可复核握手、发现和调用。每行一个 UTF-8 JSON 对象，最多 8 MiB，支持 2025-11-25。

```jsonl
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"reader","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/list"}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"inspect_conflicts","arguments":{"text":"<<<<<<< a\nred\n=======\nblue\n>>>>>>> b\n"}}}
{"jsonrpc":"2.0","id":4,"method":"tools/call","params":{"name":"merge_conflicts","arguments":{"text":"<<<<<<< a\nred\n=======\nblue\n>>>>>>> b\n","version":1,"sourceId":"5cb4af68b0d5deba45b00434f536976dc957a555a27ab88047d922a6467f07b3","choices":[{"id":1,"choice":"theirs"}]}}}
```

第 3 个请求返回的第 1 块中，我方为 `"red\n"`，基线为 `null`，对方为 `"blue\n"`。第 4 个请求返回的 `result.content[0].text` 解析后为 `{"text":"blue\n"}`。同样的参数走 CLI 会直接输出 blue 和一个 LF。遇到 JSON-RPC 错误或 `isError: true`，修正后再调用。

## 适用范围

- 只处理 UTF-8 纯文本。文件读取保留 BOM、非冲突段和选中侧的行尾。若结束标记位于文件末尾且没有换行，则去掉非空替换内容最后一个换行。手改采用起始标记所在行的换行方式，必要时补行尾。删除整个块不会改动相邻段已有的换行。
- 支持行首的 merge、diff3、zdiff3 标记，同块宽度须一致且为 3–128。标签前留空白，分隔线不加标签。类似标记的行属于保留语法。嵌套、错位、未闭合、空字符或无效 UTF-8 会报错。工具不能判断代码语义，也不处理仓库级冲突或二进制文件。
- 原文与所有手改内容各限 524,288 个 UTF-16 单元。原文最多 30,000 行，每行 8,192 个单元，最多 500 块，每块结束与起始标记行号之差不超过 2,000。

## 源码与复测

解压 **LXMergeKestrel-Source.zip**，进入其中唯一的项目目录，运行 `node build.cjs` 可用内建模块重建单文件网页。运行 `node --test tests/core.cjs` 和 `node --test tests/adapter.cjs`。浏览器复测工具见[测试记录](docs/testing.md)。可用 SHA256SUMS.txt 校验附件。初版没有旧数据迁移，保留原文即可回退。
