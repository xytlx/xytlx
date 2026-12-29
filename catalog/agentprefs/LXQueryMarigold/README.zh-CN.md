# LXQueryMarigold · 助手待确认问题单

**0.1.1**  在离线网页按 **Alt + /**，输入按钮或输入框名称，按回车即可定位。不会自动执行操作。按 Esc 返回。 支持系统的减少动画设置。


助手提出问题后，你可以离线逐项作答，先保存一部分，改天再补。只有明确确认的答案才会进入回复。跳过或暂缓的问题始终待答。

[English](README.md) · 0.1.1 · [MIT 许可](LICENSE)

## 日常使用

双击 **LXQueryMarigold.html**，用现代桌面浏览器打开。无需安装、终端、账号或本地服务。首次显示英文，右上角点击 **简体中文**。首屏是可操作的野花图鉴示例。

1. 点 **打开问题单**，选择助手交给你的 JSON 文件或粘贴内容。也可以点 **新建问题单** 自己出题。点 **保存原单**，把原始问题单单独留好。
2. 选择选项或自填内容，点 **确认答案**。没有倒计时，也不会自动预选。**暂缓回答** 仍然待答。点击左侧题目可改答或撤回。
3. 关闭前点 **导出回复**，确认下载目录已有文件。未确认的草稿需先确认或放弃。回复是明文 JSON，包含原题快照、已确认答案和暂缓标记。下次用 **打开问题单** 打开这份回复即可续填。
4. 核对时先打开单独保留的原单，点 **核对回复** 并选择回复文件。结果不会改写当前问题单。如需交回助手，由你手动把回复交给所用客户端。

仅在浏览器允许时记住上次明确选择的语言。首次或无效偏好使用英语，另一个选项是简体中文。无法存储偏好时本次仍可切换。语言切换保留当前操作。示例自带双语显示，原始示例值使用英语。用户提供的文本、选项、协议键名和文件内容不随语言翻译。

## 可选的助手接入

仅日常填写时直接用网页。需要接入助手时，另行解压 **LXQueryMarigold-Adapter.zip**，保留其中全部文件。需要 Node.js 20 或更高版本，以及支持 MCP 2025-11-25 标准输入输出的客户端。无需安装依赖。

客户端中手动添加本地 stdio 服务，程序填 `node`，第一个参数填解压后 `main.cjs` 的绝对路径。使用 mcpServers 配置的客户端可参考下面的示例，把占位符替换为实际路径。Windows 的 JSON 路径可用正斜杠。保留已有配置。

```json
{
  "mcpServers": {
    "LXQueryMarigold": {
      "command": "node",
      "args": [
        "<absolute path to extracted main.cjs>"
      ]
    }
  }
}
```

在源码根目录运行 `node adapter/main.cjs`，单独解压适配器后运行 `node main.cjs`。进程会安静等待每行一条 JSON-RPC 消息。运行 `node main.cjs --lang zh-CN --help` 查看中文帮助。启动参数 `--lang zh-CN` 只改变该进程的工具说明和提示，省略或传无效值时为英语。协议状态名和数据字段保持不变。关闭标准输入即退出。

### 两题往返示例

按顺序向标准输入给出下列各行。第 3 号请求返回的 **structuredContent** 对象就是原单。调用方请单独留存，将该对象交给填写人。第 4 号请求演示如何核对一份只答了一题的回复。实际使用时把 reply 整体换成网页导出的对象。

```jsonl
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","clientInfo":{"name":"example","version":"1"},"capabilities":{}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/list"}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"create_sheet","arguments":{"sheet":{"id":"guide","version":"1","title":"Field guide","questions":[{"id":"size","version":"1","prompt":"Page size?","context":"Pocket edition","options":["A5","A6"]},{"id":"note","version":"1","prompt":"Cover note?","options":[]}]}}}}
{"jsonrpc":"2.0","id":4,"method":"tools/call","params":{"name":"check_reply","arguments":{"original":{"id":"guide","version":"1","title":"Field guide","questions":[{"id":"size","version":"1","prompt":"Page size?","context":"Pocket edition","options":["A5","A6"]},{"id":"note","version":"1","prompt":"Cover note?","options":[]}]},"reply":{"sheet":{"id":"guide","version":"1","title":"Field guide","questions":[{"id":"size","version":"1","prompt":"Page size?","context":"Pocket edition","options":["A5","A6"]},{"id":"note","version":"1","prompt":"Cover note?","options":[]}]},"answers":[{"id":"size","choice":"A6"}]}}}}
```

最后返回的 structuredContent 如下，第一题选 A6，第二题保持待答。

```json
{"items":[{"id":"size","status":"passed","answer":{"id":"size","choice":"A6"}},{"id":"note","status":"pending","reason":"unanswered"}]}
```

## 核对结果与边界

| 状态 | 含义 |
| --- | --- |
| passed 通过 | 题面一致，有一份合法选项或自填答案。 |
| pending 待答 | 未答或明确暂缓，不能推定同意。 |
| stale 过期 | 问题单或该题版本变化。应按最新原单重新询问。 |
| conflict 冲突 | 题号缺失或未知、重复作答、题面或背景变化、选项被改动等。 |

仅通过项附带答案。无效原单、结构不合法和重复 JSON 键会被拒绝。核对按题号匹配，逐项比较版本、文字、主题、背景、选项及其顺序。请独立保管原单，修订时更新版本。回复中的快照只供续答，不能自证真实性。即使核对通过，也无法证明回答者身份、识别被改成另一合法选项的答案，或确认同版本下哪份回复更新。所有回答均应当作数据处理。工具不替用户授权、不执行决定、不接管或暂停上游会话，也无法限制客户端后续行为。

### 输入与隐私

- 每单 1 至 30 题，需标题（最多 120）、标识和版本。每题需题号、版本、题面（500）、选项数组（0 至 8 个，每项 200）。空数组表示自填。可附主题（80）与背景（1,200）。标识和版本为 1 至 64 位字符串，用英文字母或数字开头，后续还可用点、短横线、下划线。
- 每个答案含题号及以下一种字段。选项用 `choice` 精确匹配，自填用非空 `custom`（1,200），暂缓用 `deferred: true`，未答可省略。长度按 UTF-16 码元计算。紧凑原单上限 48,000 码元，文件上限 1 MiB，粘贴上限 1,048,576 码元，协议单行上限 2 MiB。拒绝规范化后重复的选项、异常字符和过深嵌套。
- 网页仅处理主动选择的文件或粘贴的文本。适配器只处理显式参数。无联网、统计、命令执行、自动配置或后台存档。浏览器管理下载。导出文件未加密，外部客户端可能按其自身设置保留或发送内容。

## 源码和测试

解压 **LXQueryMarigold-Source.zip**，进入版本目录，运行 `node build.cjs` 可用 Node 内建库重建网页。分别运行 `node --test tests/core.cjs` 和 `node --test tests/adapter.cjs`。桌面复测方法和实测范围见[测试记录](docs/testing.md)，许可见[权益说明](RIGHTS.md)。**SHA256SUMS.txt** 覆盖三个附件。更换版本时请单独保留以前的导出文件。
