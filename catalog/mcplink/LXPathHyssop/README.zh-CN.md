# LXPathHyssop｜助手命令查找路径诊断

**0.1.1**  在离线网页按 **Alt + /**，输入按钮或输入框名称，按回车即可定位。不会自动执行操作。按 Esc 返回。 支持系统的减少动画设置。


同一个 npx，终端能找到，助手却找不到，或者两边选中了不同版本。把两份脱敏后的 PATH 和已知可执行文件清单放在一起，就能看到差异出在哪个目录、谁先命中，以及调整助手查找顺序后的结果。

[English](README.md) · [适配器说明](adapter/README.md) · [测试记录](docs/testing.md)

## 日常使用

双击 **LXPathHyssop.html** 即可在桌面浏览器离线使用，无需安装 Node。首次使用默认英文，点右上角 **简体中文** 即时切换。只在本机记住明确选择的语言，存储不可用时本次仍能切换，偏好无效则恢复英文。关闭前请自行导出工作。

1. 从左上方示例菜单选择“示例 · 缺少目录”。助手未命中。点“尝试终端优先”，两侧会命中同一个文件。点“撤销一步”返回原始结果。
2. 处理自己的数据时点“清空”，填启动器文件名，选择 Windows 或 POSIX，再粘贴同一台机器上终端与助手的两份 PATH。两边及文件清单中的隐私信息请用一致的代号替换。不要提交完整环境、日志、令牌或密码。
3. 在“已知可执行文件”中每行填一条已确认可用的绝对文件路径。点“对照路径”或按 Ctrl+Enter。没有清单也能比较目录顺序，但无法推断命中。连线对应相同目录，“详细解释”可核对优先级、重复目录、被遮挡文件、跳过的扩展名和疑似临时路径。
4. 点助手行内的向上箭头，将该目录移到预演首位。也可以手动输入另一份助手 PATH，逐步调整并撤销。两份原始 PATH 都不变。若启动器还依赖其他命令，请单独检查那个命令。
5. 导出报告默认隐藏原名和路径，仍会保留平台、顺序、数量与状态。要继续编辑，请另存未脱敏案例，之后用“导入 JSON”打开。案例包含原始输入和最后一次预演，请妥善保管。报告不能充当可恢复案例。

## 接入助手或使用命令行

网页负责手动对照。接入助手时，另行解压 **LXPathHyssop-Adapter.zip**，保留全部文件，并准备 Node.js 20 或更高版本。无需安装第三方运行包。

1. 在支持本地 MCP 标准输入输出的客户端手动添加 LXPathHyssop。命令填 node，第一个参数填解压后 main.cjs 的绝对路径。如果助手本身找不到 node，命令改填可信的 Node 可执行文件完整路径。
2. 中文说明和输出另加两个参数 `--lang` 和 `zh-CN`。网页偏好不会影响命令行或 MCP，每次启动默认英语。字段名、代码和输入原文不翻译。使用源码时可在项目根目录启动 `node adapter/main.cjs`。
3. 支持 mcpServers 格式的客户端可以参照下例，替换成实际路径，保留其他配置。保存后重新连接。程序本身不会自动设置客户端。

~~~json
{
  "mcpServers": {
    "LXPathHyssop": {
      "command": "node",
      "args": ["D:/Tools/LXPathHyssop/main.cjs", "--lang", "zh-CN"]
    }
  }
}
~~~

连接后查找 **compare_paths**，把下面的 JSON 作为参数。也可以直接保存为 UTF-8 的 case.json 导入网页。

~~~json
{"platform":"posix","command":"npx","terminal":"/opt/node/bin:/usr/bin","assistant":"/usr/bin","files":["/opt/node/bin/npx"],"trial":"/opt/node/bin:/usr/bin"}
~~~

在 MCP 2025-11-25 握手完成后，对应请求如下。

~~~json
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"compare_paths","arguments":{"platform":"posix","command":"npx","terminal":"/opt/node/bin:/usr/bin","assistant":"/usr/bin","files":["/opt/node/bin/npx"],"trial":"/opt/node/bin:/usr/bin"}}}
~~~

返回的 result.content[0].text 是 JSON 文本。before.outcome 为 terminalOnly，助手命中为 null。trial 将 /opt/node/bin 加到助手首位，after.outcome 变为 same，两边均命中 /opt/node/bin/npx。完整握手示例见[适配器说明](adapter/README.md)。

如只想使用命令行，在已解压目录中打开 PowerShell 7，运行 `Get-Content -Raw -Encoding utf8 ./case.json | node main.cjs compare --lang zh-CN`。查看帮助用 `node main.cjs --help --lang zh-CN`。CLI 和 MCP 默认保留输入名称，传入 `"redact":true` 可隐藏返回结果中的名称与路径。客户端仍可能记录请求，请先自行脱敏。

## 模型和限制

- Windows 用分号分隔。目录中有分号时用英文双引号包住整条目录。忽略大小写并统一正反斜线。文件名带点时按原名查找，否则在每个目录内按 PATHEXT 顺序尝试，默认 .COM;.EXE;.BAT;.CMD。POSIX 用冒号并区分大小写。
- 两侧共用平台、命令名、候选清单和扩展名顺序。只根据输入模拟，不读取机器环境、不扫描磁盘、不执行命令、不联网、不改变任何全局设置。浏览器仅打开你选择的文件。
- 空条目、相对路径、上级目录和未知变量无法可靠展开。临时目录仅根据名称提示。未命中仅表示给出的清单中没有匹配。无法判断实际文件存在性、权限、别名、符号链接、登录脚本及客户端的额外行为。
- 导入文件、单次命令行输入和每行协议均限 256 KiB。每份 PATH 最多 128 项、32,768 个字符，每个目录最多 1,024 个字符。文件清单最多 256 条，每条最多 1,024 个字符，合计最多 65,536 个字符。
- **LXPathHyssop-Source.zip** 包含源码、网页、适配器和测试。源码根目录运行 `node build.cjs` 重建网页，运行 `node --test tests/core.cjs` 和 `node --test tests/adapter.cjs` 复验。SHA256SUMS.txt 用于核对三个附件。已在 Windows 桌面 Chrome 和 Edge 测试，未在 macOS 真机测试。

0.1.1 为首版。停用时删除自己添加的客户端条目并移除本地文件即可。[MIT 许可证](LICENSE) · [独立兼容说明](RIGHTS.md)
