# LXProseOusel · 助手文案术语规范器

**0.1.1**  在离线网页按 **Alt + /**，输入按钮或输入框名称，按回车即可定位。不会自动执行操作。按 Esc 返回。 支持系统的减少动画设置。


按项目词表校对助手写出的稿件。禁用词只出现一次也会标出来。逐处同意、略过或撤销，最后导出修订稿。[English](README.md)

## 日常校稿

下载 **LXProseOusel.html**，保存到本机后双击，用桌面浏览器打开。无需安装 Node.js，无需账号。若下载的是源码包，请先完整解压。首次打开显示英文，右上角可选「简体中文」。

1. 首屏是虚构的观察笔记。点击黄色标记，试用「接受」「略过」或「撤销」。也可从右侧清单重新选择任一处。
2. 打开「项目词表」。可以导入 JSON 数组，或清空示例词表后新增词条。填写禁用词和首选词，按需设置大小写、整词和例外，逐条保存。用「导出 JSON」留下可复用的词表。换稿时沿用当前词表。
3. 选择「新建稿件」粘贴文本，或用「打开文件」选择 UTF-8 文本或 Markdown。编辑原文或修改词表后重新检查。
4. 「整稿预览」展示实际修订内容，可复制全文。点击「导出修订稿」下载新的 UTF-8 文件。仅已接受处生效，原文件不变。若浏览器拒绝复制，可手动复制已选中的预览。

网页只在内存中保留稿件、决定和词表，刷新或关页前请分别导出。只在本机记住明确选择的语言。偏好无效时使用英文，无法存储时仍可在本次切换。系统文件对话框使用系统语言。网页不读取剪贴板，不请求网络。

## 词表示例

```json
[
  {"from":"old","to":"new","caseSensitive":false,"wholeWord":true,"exceptions":["old town"]},
  {"from":"进行分类","to":"分类"}
]
```

必填项是禁用词 `from` 和首选词 `to`，均为非空单行，不能相同。默认忽略大小写，按首选词原样替换。已与首选词完全相同的内容不标记。整词匹配会检查相邻的字母、汉字、数字、组合标记和下划线，中文连续文本通常应关闭。例外短语只对该条规则生效，并沿用其大小写设置。

重叠时先取起点靠前的词，同一起点优先长词，再按词表顺序决定。一次修订只扫描原稿，不会连锁替换。工具不检测句式或重复段落，不改变模型的写作习惯。

跳过常见反引号内联代码、反引号和波浪线围栏、Markdown 链接目标及显式网址，链接显示文字仍可校改。解析有边界，请人工复查复杂嵌套、未配对标记、快捷引用、HTML 及缺少协议和 www 的网址。在编辑框修改文本时，换行按浏览器规则处理。导入 UTF-8 文件时不会保留字节顺序标记。

单个文件或协议请求最多 2 MiB，稿件最多 60,000 个 UTF-16 单元，词表最多 120 条，每个词最多 120 单元。每条可设 12 个例外短语，各 240 单元。单次最多 1,000 处标记。候选与例外累计超过 500,000 次时停止。请在代码块外分段检查。

## 可选的助手接入

网页与助手独立运行，不共享稿件或语言设置。接入助手或使用命令行才需要 Node.js 20 以上版本。解压 **LXProseOusel-Adapter.zip**，保留全部文件。在该目录运行 `node main.cjs --help --lang zh-CN` 查看帮助。

在助手客户端添加本地 stdio 服务。命令填写 `node`，第一个参数是解压后 main.cjs 的绝对路径，后面另填 `--lang` 和 `zh-CN`。若客户端接受 JSON，可参考下例，替换路径并把 en 换成 zh-CN。Windows 路径可用正斜杠。重连后检查能否发现 analyze_draft 和 revise_draft。源码目录可直接运行 `node adapter/main.cjs`，服务等待消息时不显示文字。

```json
{"mcpServers":{"LXProseOusel":{"command":"node","args":["/absolute/path/to/main.cjs","--lang","en"]}}}
```

以下是依次发送的五行消息。收到初始化响应后再发通知。先检查分析结果，再发最后一行，仅同意第二处。

```jsonl
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"reader","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/list"}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"analyze_draft","arguments":{"text":"old 旧","rules":[{"from":"old","to":"new"},{"from":"旧","to":"新"}]}}}
{"jsonrpc":"2.0","id":4,"method":"tools/call","params":{"name":"revise_draft","arguments":{"text":"old 旧","rules":[{"from":"old","to":"new"},{"from":"旧","to":"新"}],"accept":["1ud60p1-4"]}}}
```

分析应返回 `1ud60p1-0` 与 `1ud60p1-4`，最后在 `result.structuredContent` 得到 `{"text":"old 新","applied":1}`。实际使用时，两次调用提供相同原文和同序词表数组。修改内容后应重新分析。工具校验编号，无法判断是否有人亲自批准。建议在客户端逐次确认。适配器不联网、不读取稿件路径、不改助手配置。外部助手可能另行发送或保存输入。

只用命令行时，运行 `node main.cjs analyze`，输入 `{"text":"old 旧","rules":[{"from":"old","to":"new"},{"from":"旧","to":"新"}]}`，在新行按 Windows 的 Ctrl+Z 后回车或 macOS 的 Ctrl+D 结束输入。运行 `node main.cjs revise` 时在同一对象增加 `"accept":["1ud60p1-4"]`。请使用 UTF-8 标准输入。命令行和 MCP 的语言参数只影响本进程的说明与错误提示，结果字段保持固定，稿件与词表不翻译。

## 源码和复验

解压 **LXProseOusel-Source.zip**，在项目根目录执行 `node build.cjs` 重建单文件。执行 `node --test tests/core.cjs tests/adapter.cjs` 复验核心与适配器。见[测试说明](docs/testing.md)。本版仅实测 Windows 桌面 Chrome 和 Edge，未验证 macOS 真机。

版本 0.1.1 · [MIT 许可](LICENSE) · [独立兼容说明](RIGHTS.md)
