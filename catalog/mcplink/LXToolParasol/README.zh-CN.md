# LXToolParasol 0.1.1 · MCP 工具开关方案

**0.1.1**  在离线网页按 **Alt + /**，输入按钮或输入框名称，按回车即可定位。不会自动执行操作。按 Esc 返回。 支持系统的减少动画设置。


为不同任务准备工具清单，对照原设置或另一套已应用的方案检查变化，核准后只复制需要替换的 Codex 开关字段。

[English](README.md) · [测试记录](docs/testing.md) · [授权说明](RIGHTS.md)

## 日常使用

双击 **LXToolParasol.html** 即可在桌面浏览器离线使用，无需安装 Node、登录或连接助手。首次为英文，点右上角 **简体中文** 即时切换。程序仅在手动选择后尝试在本机保存语言偏好。无法存储时本次仍可切换，缺失或无效偏好回退英文。

1. 先试虚构示例中的开关。使用自己的设置时点 **新建名册**，输入一个已有服务器名、完整原始工具名册和当前开关字段。工具名每行一个或用英文逗号分隔。请勿粘贴完整配置、网址、命令或凭据。
2. 点 **新增方案**，从当前设置或另一方案复制。每份名册可保存 1–4 套方案。点击任务列或开关选择目标，**当前** 列始终显示初始输入。
3. 在 **对照基准** 中选择实际已应用的方案，尚未改动时选 **当前**。例如先应用了资料检索，再切到文档编写，基准应选资料检索。**仅看变化** 只筛选可见性改变的行。用 **查看设置** 检查未引起可见性变化的字段。
4. 核对基准与实际配置相符，确认无误后勾选 **我已复核这些变更**，点击 **复制变更**。若浏览器阻止复制，请对已选片段按 Ctrl+C 或 ⌘C。先自行备份，只在已有的对应服务器表内替换或添加变更字段，每个键只写一次。保留其他设置，勿重复表头或覆盖整份文件。回退时还原备份中的原始字段。
5. **保存方案** 下载版本 1 的 JSON 文件。关闭前确认下载成功。以后用 **打开方案** 恢复原名册、开关、方案和选中列。重新打开后需重选对照基准、重新复核。文件和剪贴板可能含内部名称，请妥善保管。

## 输入边界

例如服务器名为 `notes`，工具名册为 `read` 和 `edit`。以下输入只允许 `read` 可见。

```toml
[mcp_servers.notes]
enabled = true
enabled_tools = ["read", "edit"]
disabled_tools = ["edit"]
```

表头可省略，若填写则须与服务器对应。仅支持上面三个键。每行一个赋值，布尔值小写，单行数组用英文双引号，可有空行和 `#` 注释。不支持其他表、连接字段、重复键、单引号、转义、跨行数组及末尾多余逗号。开关文本最多 65,536 个字符。

名册须有 1–128 个不同工具。每个名单最多 128 个不重复名称。工具名长度 1–128，限英文字母、数字、下划线、短横线和点，不能全是点。服务器名长度 1–64，使用相同字符但不能有点。按原始名称区分大小写，不支持通配符。

服务器默认开启。省略 `enabled_tools` 时默认允许所有工具，包括将来新增的工具。显式空数组表示全部隐藏。`disabled_tools` 优先。已有允许名单时编辑会维持限制，未设置允许名单时通过禁用名单控制。关闭服务器会隐藏全部工具，保留过滤设置。名册之外的规则会提示并保留。参见 [Codex MCP 配置说明](https://developers.openai.com/codex/mcp/)。

结果仅反映显式输入，无法验证真实连接、认证、插件策略、其他配置层和运行权限。页面不会读取系统配置或连接服务器。工作数据保留在内存中，手动下载或复制才会导出。打开方案只接受本软件保存的 UTF-8 JSON，最大 256 KiB。

## 按需接入助手

接入助手才需要 **Node.js 20 或更高版本** 和 **LXToolParasol-Adapter.zip**。解压后在支持 MCP stdio 的客户端手动添加本地服务，命令填 `node`（或其可执行文件绝对路径），首个参数填解压后 `main.cjs` 的绝对路径。若希望工具描述、帮助和报错为中文，再分别添加 `--lang` 和 `zh-CN` 两个参数。默认为英文，命令参数独立于网页偏好。JSON 键、工具名称和 TOML 保持原样。

适配器不安装依赖、不写配置、不接触其他服务器。助手可能把您提供的内容交给自身服务商，只传递允许分享的工具名和开关。停止使用时从客户端移除该条目。

在源码目录运行 `node adapter/main.cjs`，或解压适配器后运行 `node main.cjs`。无子命令时等待 stdio 输入。按下面的顺序发送消息，每行一个 JSON 对象，收到初始化响应后再发就绪通知。

```jsonl
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"example","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/list"}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"plan_changes","arguments":{"server":"notes","tools":["read","edit"],"current":{},"edits":{"hide":["edit"]}}}}
```

第 3 号响应中 `result.structuredContent.visible` 为 `["read"]`，`changes.hidden` 为 `["edit"]`，`snippet` 为 `disabled_tools = ["edit"]`。`content[0].text` 同时返回同一结果的 JSON 字符串。仅核算时改用 `preview_policy`，去掉 `edits`。`current` 可选，`edits` 可含布尔值 `enabled` 和互不重叠的名册子集 `show`、`hide`。`eligible` 表示服务器开关生效前的过滤结果。生成的片段仍须人工核对。

也可在适配器目录单独使用命令行。子命令从标准输入读取一个参数对象，读到结尾后输出 JSON。协议每行、命令行每次输入最多 256 KiB，JSON 最多嵌套 16 层。

```sh
node main.cjs --help
node main.cjs --lang zh-CN --help
node main.cjs --example | node main.cjs plan_changes
```

## 源码与复测

解压 `LXToolParasol-Source.zip` 后进入版本目录。运行 `node build.cjs` 可用 Node 内置模块重新生成同一网页，运行 `node --test tests/core.cjs tests/adapter.cjs` 验证核心和适配器。浏览器测试另需开发环境，详见[测试记录](docs/testing.md)。可用 `SHA256SUMS.txt` 核对附件。首次发行，更新网页时请保留已下载的方案文件。

MIT · 2026 xytlx
