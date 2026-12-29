# LXDiagnosticCovelet 0.1.1 ｜ 长报错分层阅读

**0.1.1**  在离线网页按 **Alt + /**，输入按钮或输入框名称，按回车即可定位。不会自动执行操作。按 Esc 返回。 支持系统的减少动画设置。


把 TypeScript 的长报错展开成原因树，选中某一条原因，只复制它的上层路径和需要的源码行。[English](README.md)

## 日常使用

1. 双击 **LXDiagnosticCovelet.html**。普通桌面浏览器即可离线打开，无需安装 Node.js。首屏是合成示例，右上角选择「简体中文」。
2. 选择「粘贴诊断」，粘贴编译器输出或选择 UTF-8 文件。需要代码时，展开「附上源码」，填写与报错完全相同的文件路径，粘贴或选择对应的完整源码文件。点击「分层阅读」。
3. 按文件或 TS 编号分组，检索消息，展开并选择原因。点「预览摘录」，核对路径和源码后复制或另存。可取消附带源码。浏览器阻止复制时，按 Ctrl+C 或 ⌘C 复制已选文字。

「查看原文」可以保存或编辑完整输入。完全重复的条目合并计数，底栏保留总数。相关位置单独列出。源码下方的数字可跳回上层原因。关闭页面前请保存所需内容。浏览器只记住主动选择的语言，存储受限时可能只在当前页面有效。首次打开或偏好无效时使用英语。切换语言只影响界面和导出说明，代码、文件名及报错原文保持原语言。

## 输入范围和定位

支持常见的 `file(line,column): error TS…`、`file:line:column - error TS…`、ANSI 彩色文本、诊断对象及其数组。JSON 可使用 `fileName` 或 `file.fileName`、`start`、`length`、`relatedInformation` 和 `messageText` 消息链。请导出不含循环引用的公开字段，例如

```json
{"fileName":"a.ts","start":0,"length":3,"code":2322,"messageText":{"messageText":"Mismatch","next":[{"messageText":"Wrong unit"}]}}
```

行列从 1 开始，偏移按 UTF-16 代码单元从 0 开始，结束位置不包含在内。浏览器粘贴可能统一换行符，使用字符偏移定位时建议直接选择原 UTF-8 源码文件。文件名必须精确匹配。网页摘录最多附带定位行前后各 4 行。缺少长度时只标起点。纯文本按缩进判断上下层，特殊换行、地区格式或截断信息请查原文。无结构文本仍可阅读，JSON 结构错误时可直接修正。

## 接入助手

只有在需要助手直接调用工具时，才需解压 **LXDiagnosticCovelet-Adapter.zip** 并使用 Node.js 20 或更新版本。文件须放在同一目录。手动在支持 MCP stdio 的客户端中添加服务，命令填 `node`，第一个参数填解压后 `main.cjs` 的完整绝对路径。需要中文说明时再依次添加 `--lang`、`zh-CN` 两个参数。源码目录下可用 `node adapter/main.cjs`，适配器目录下可用 `node main.cjs`。启动后安静等待输入，不需要网址、令牌或安装依赖。

以下为可复测的请求。每行一条 UTF-8 消息，收到初始化回复后再发第二行。

```jsonl
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"sample","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"ping"}
{"jsonrpc":"2.0","id":3,"method":"tools/list"}
{"jsonrpc":"2.0","id":4,"method":"tools/call","params":{"name":"diagnostic_tree","arguments":{"input":"a.ts(2,1): error TS2322: Mismatch\n  Wrong unit\n    Expected miles\n  Unrelated"}}}
{"jsonrpc":"2.0","id":5,"method":"tools/call","params":{"name":"diagnostic_path","arguments":{"input":"a.ts(2,1): error TS2322: Mismatch\n  Wrong unit\n    Expected miles\n  Unrelated","id":"1.1.1","source":{"file":"a.ts","text":"// route\nsetMiles(km)"},"radius":0}}}
```

协议版本为 `2025-11-25`，初始化通知没有回复，ping 返回空对象。第 4 个请求通过 `diagnostic_tree` 返回原文和带编号的定位树。第 5 个请求通过 `diagnostic_path` 返回 **Mismatch → Wrong unit → Expected miles** 和第 2 行 `setMiles(km)`，排除旁支。结果同时包含文本 JSON 和 `structuredContent`。每次调用独立，选路径需再传同一输入和节点编号。关闭标准输入即可停止。

网页可以只复制一条路径交给助手。用 MCP 时，客户端能看到传给它的完整输入。本工具不联网、不扫描项目、不按路径读取文件、不运行输入、不修复代码、不改客户端配置。请自行核对分享内容和客户端的存储、联网设置。

## 单次命令行

在适配器目录用支持输入重定向的 cmd 或 bash 执行，输入文件需自行提供。

```sh
node main.cjs --help
node main.cjs --lang zh-CN --help
node main.cjs --tree < diagnostics.txt
node main.cjs --path 1.1 < diagnostics.txt
node main.cjs --path 1.1 --request < request.json
```

最后一条的 `request.json` 示例

```json
{"input":"a.ts(1,1): error TS2322: Mismatch\n  Check distance","source":{"file":"a.ts","text":"setMiles(km)"},"radius":0}
```

`radius` 指源码上下文半径，取 0–8 的整数，默认 2。命令行语言由 `--lang en` 或 `--lang zh-CN` 指定，默认英语，不写本机偏好。它只改变帮助、错误提示和工具说明，JSON 键名、路径和数据不变。

## 限制和复测

诊断最多 262,144 个 UTF-16 代码单元、2,000 个节点、48 层，源码上限 524,288 个代码单元，文件名上限 2,048 个代码单元。命令行输入和协议单行上限均为 2 MiB。超限时请分批。

源码根目录运行 `node build.cjs` 重建 HTML，运行 `node --test tests/core.cjs tests/adapter.cjs` 测试。浏览器步骤及实测范围见[测试记录](docs/testing.md)。校验下载文件可对照 SHA256SUMS.txt。采用 [MIT 许可](LICENSE)，权益见 [RIGHTS.md](RIGHTS.md)。
