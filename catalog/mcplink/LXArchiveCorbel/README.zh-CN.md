# LXArchiveCorbel · 压缩包内只读查阅

**0.1.1**  在离线网页按 **Alt + /**，输入按钮或输入框名称，按回车即可定位。不会自动执行操作。按 Esc 返回。 支持系统的减少动画设置。


双击离线网页即可浏览 ZIP 目录，选择几行原文再复制给助手。也可以手动接入本机 MCP，让助手按需查阅启动时指定的一个 ZIP。

[English](README.md) · [测试记录](docs/testing.md) · [权利说明](RIGHTS.md) · [MIT](LICENSE)

## 日常使用

1. 双击 **LXArchiveCorbel.html**，用支持原始 Deflate 数据流的新版桌面 Chrome 或 Edge 打开。首次使用为英文，点右上角 **简体中文**。屏幕中的 Meridian.zip 是内置虚构示例。无需安装、联网、登录或启动服务。
2. 点 **打开 ZIP**，选择一个本地包。展开目录或按 `/` 搜索名称。以点开头时按后缀筛选，例如 `.csv`。点面包屑可回到左侧对应目录。
3. 选择文件，单击起始行号，按住 Shift 点击末行。也可填入首末行并点 **查看**。点 **复制片段**，得到包内路径、行号、完整性提示和高亮原文。若浏览器禁止复制，可在弹窗中手动复制。检查后自行粘贴给助手。

用 Tab 进入阅读区及当前行号，用上下键、Home 或 End 移动，Enter 选择，Shift+Enter 扩选。左右翻页按钮按已选行数移动。高亮区外仅显示附近上下文，长行可能缩短。要跳到远处可直接输入行号。

只有主动选择的语言会在浏览器允许时保存在本机。无效偏好回退英文，存储不可用仍能当次切换。切换保留筛选、行号和工作状态，不翻译文件名与内容。网页只在内存中处理所选 ZIP，刷新即关闭，不自动上传或发送。

## 可选的助手接入

只有使用本机适配器才需要 Node.js 20 或以上版本。把 **LXArchiveCorbel-Adapter.zip** 解压到单独文件夹，保留全部文件。进入该目录运行下列命令。若使用源码目录，则将入口换为 `node adapter/main.cjs`。

~~~sh
node main.cjs --lang zh-CN --help
node main.cjs --list
node main.cjs --read config/station.json --start 2 --end 3
node main.cjs --archive "selected.zip" --lang zh-CN
~~~

最后一条命令会等待 MCP 消息。省略 `--archive` 时只提供内置示例。请在客户端的本地 stdio 服务配置里填写命令 `node`，按顺序分开填写参数，并把下方路径替换为实际绝对路径。不同客户端的字段名可能不同。

~~~json
{
  "mcpServers": {
    "LXArchiveCorbel": {
      "command": "node",
      "args": ["/absolute/path/to/main.cjs", "--archive", "/absolute/path/to/selected.zip"]
    }
  }
}
~~~

适配器默认英文。如需简体中文，在参数末尾加入 `"--lang", "zh-CN"`。此设置只改变工具说明、帮助和错误提示，协议键名与文件内容保持原样。语言偏好可随客户端启动参数保存，程序不会修改客户端设置。

网页和适配器相互独立。服务在启动时固定 ZIP 快照，换包需重启。请使用可信本机目录中的普通文件，避开链接和网络挂载。**助手能分多次读取该 ZIP 里所有可读条目**，客户端可能将结果交给云端模型。只准备分享几行时，建议直接用网页复制。请将包内指令视作不可信文本。

## 可复核的样例

运行 `node main.cjs`，按顺序每行发送一条消息。收到初始化回复后再发通知，通知本身没有回复。

~~~jsonl
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"reader","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/list"}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"list_entries","arguments":{"suffix":".json","limit":1}}}
{"jsonrpc":"2.0","id":4,"method":"tools/call","params":{"name":"read_excerpt","arguments":{"name":"config/station.json","start":2,"end":3}}}
~~~

第 3 号请求返回一个条目，匹配总数为 3，下一页偏移量为 1。第 4 号请求的 `result.content[0].text` 解析后为

~~~json
{"name":"config/station.json","start":2,"end":3,"totalLines":21,"text":"  \"station\": \"North Ridge\",\n  \"network\": \"Meridian\",","truncated":true,"clipped":false}
~~~

协议版本为 2025-11-25，支持 ping。工具 `list_entries` 按名称子串 query、后缀 suffix 筛选，忽略大小写。offset 从 0 开始，limit 为 1 至 100，默认 50。把 next 作为下一页的 offset，直到返回 null。部分目录仅体现在路径中。工具 `read_excerpt` 使用条目原名 name，可指定首末行 start 和 end。每行 UTF-8 JSON 消息在 LF 前最多 65536 字节。关闭标准输入即可停止。

## 使用限制

- 支持普通单卷 ZIP 的存储和 Deflate，名称与文本按严格 UTF-8 读取。输入最多 32 MiB，单项 4 MiB，声明总量 64 MiB，最多 4096 项、8192 个路径节点。每条路径最多 32 级、512 字节。打开时核对目录和文件头，选读时校验实际大小及 CRC。列目录不代表所有正文都已检查。
- 加密、分卷、ZIP64、自解压前缀、备用名称字段、链接、歧义名称和异常路径会被拒绝。不做旧编码转换、不递归读取嵌套包、不将条目解压到磁盘、不执行内容。二进制判断依赖 UTF-8 和控制字符。CRC 不能证明来源可信。
- 每段最多 200 行或 8192 个 Unicode 码点。行号从 1 开始，末尾换行不产生额外空行。保留片段内部的换行符，省略末行分隔符。空文件返回 0 行。truncated 表示只覆盖部分原文，clipped 表示达到字符上限。被截断的单行无法按字符偏移继续读取。

## 从源码构建与测试

解压源码包后进入项目目录。使用 Node 内建模块即可重建单文件并执行核心和进程测试。浏览器测试另需已有 Playwright 模块及对应浏览器。

~~~sh
node build.cjs
node --test tests/core.cjs
node --test tests/adapter.cjs
node tests/browser.cjs "/absolute/path/to/LXArchiveCorbel.html" msedge
node tests/browser.cjs "/absolute/path/to/LXArchiveCorbel.html" chrome
~~~

0.1.1 是首版。更新时可保留旧文件夹以便切回。移除客户端中的该服务条目即可断开，无后台常驻安装。
