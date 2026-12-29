# LXPromptPentimento · 提示词版本试验簿 0.1.1

**0.1.1**  在离线网页按 **Alt + /**，输入按钮或输入框名称，按回车即可定位。不会自动执行操作。按 Esc 返回。 支持系统的减少动画设置。


把提示词的每次修改存为独立版本，用同一批输入对照两版回答。可以匿名盲选、记录理由，选定保留版，也可把旧稿恢复为新版本。[English](README.md)

## 日常使用

1. 保存并双击 **LXPromptPentimento.html**。用近期桌面浏览器打开即可，无需安装、联网、终端或模型密钥。首启为英文，点右上角 **简体中文** 切换。
2. 首屏是虚构示例。点 **匿名盲选**，填入理由，选择 A、B 或平局。提交后才显示版本对应关系。**评审结果** 显示配对数、已评数、各版胜场和平局。
3. 点 **新建试验簿**，命名并输入首版提示词。点 **新增版本** 编辑下一稿。点击左侧修订历史可将版本放入右栏，两栏的下拉框也可自由选版。
4. 用 **添加样本** 录入两版共用的测试输入，再分别粘贴实际回答。勾选 **高亮回答差异** 对照措辞。缺一侧的样本不参与盲选。更正回答会要求确认并清除涉及该回答的旧评判。
5. 在 **版本详情** 中点 **保留为发布版**，把选中版本冻结并标为本簿唯一发布版。此操作只在本簿内生效。选中旧稿点 **恢复为新草稿**，原文会追加到末尾，历史、原有发布版和回答仍保留，新稿不继承回答。**导出提示词 (.txt)** 只保存选中版本的原文。
6. **关闭前点“导出 JSON”，并到下载目录确认文件已保存。** 工作内容只在当前标签页里。下次用 **打开 JSON** 继续工作，也可打开旧备份。示例簿导出后仍有示例标记。

只有明确选过的语言会保存在浏览器本地。无效值回退为英文，存储受限时可在当前标签页切换。切换不改变原始输入、示例、文件名、评审进度和正在编辑的内容。

## 选用命令行或接入助手

普通网页使用无需此步骤。要调用命令行或 MCP，请自备 Node.js 20 或以上版本，解压 **LXPromptPentimento-Adapter.zip**。无需安装依赖。在解压目录打开 PowerShell，执行以下命令。

```powershell
node main.cjs --lang zh-CN --help
Get-Content -Raw -Encoding utf8 example.json | node main.cjs compare
```

在 POSIX 终端可运行 `node main.cjs compare < example.json`。源码根目录对应入口为 `node adapter/main.cjs`。命令行从标准输入读取一个参数对象。例如 `create` 的输入可用 `{"title":"展签","titleVersion":"初稿","prompt":"写一条展签。" }`。再调 `revise` 时传入上次返回的 `book`、父版本号 `parent`、新名称 `titleVersion` 和原文 `prompt`。网页只导入返回值中的 `book` 对象，去掉外层包装。

在支持标准输入输出的 MCP 客户端中手动添加服务。命令填 `node`，第一个参数填解压后 `main.cjs` 的绝对路径。若客户端采用下列 JSON 结构，替换占位符，Windows 路径用正斜杠或转义反斜杠。要使用中文工具说明与诊断，在路径后再加 `"--lang","zh-CN"` 两个参数。重新连接后应发现 10 个工具。语言参数只作用于本次进程，机器可读字段不变。

```json
{
  "mcpServers": {
    "prompt-notebook": {
      "command": "node",
      "args": ["<absolute-path-to-extracted-main.cjs>"]
    }
  }
}
```

直接复核协议时运行 `node main.cjs`，按顺序每行发送一条消息。收到初始化响应后再发送通知，通知本身没有响应。

```json
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"local-check","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/list","params":{}}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"compare","arguments":{"book":{"format":1,"title":"Directions","kept":1,"revisions":[{"id":1,"parent":null,"source":null,"title":"First","prompt":"Explain.","frozen":true},{"id":2,"parent":1,"source":null,"title":"Short","prompt":"Explain briefly.","frozen":false}],"cases":[{"id":1,"input":"Where?","answers":[{"version":1,"text":"Turn left."},{"version":2,"text":"Left."}],"votes":[{"a":1,"b":2,"winner":2,"reason":"Shorter"}]}]},"a":1,"b":2}}}
```

第 3 个请求返回的 `result.content[0].text` 是 JSON 字符串，含提示词与逐例差异。汇总应为 `{"total":1,"paired":1,"judged":1,"winsA":0,"winsB":1,"ties":0}`，唯一完整样本由第 2 版获胜。[工具参数](adapter/README.md)

## 限制、隐私与验证

- 网页仅读取主动选择的文件。适配器只处理标准输入，不读取任意路径、写入簿册、配置客户端或调用模型。助手客户端可能另行传输或保存输入。导出文件为明文，请自行保管。
- 单人评判，每例每对版本只保留一次决定。盲选随机排列并隐藏标签，熟悉内容的人仍可能认出版本。平局计入已评数，未配对不计胜负。
- 紧凑 UTF-8 JSON 单簿限 1 MiB，导入文件或请求限 2 MiB。最多 128 个版本、256 个样本、每个样本 512 个评判。名称限 120 字符，输入、提示词和回答各限 32,768 字符，理由限 2,000 字符。超长差异按块显示。客户端可能另有限制。
- 格式 1 使用从 1 开始的连续编号，父版本必须已存在。缺失引用、重复编号、循环或无效配对会被拒绝，当前簿保留。更换版本前请保留备份。
- 解压 **LXPromptPentimento-Source.zip**，进入版本目录。`node build.cjs` 重建网页，`node --test tests/core.cjs tests/adapter.cjs` 复测核心及适配器。详见[测试记录](docs/testing.md)。已在 Windows 桌面浏览器验证。macOS 和第三方助手宿主未实测。
- 用 `Get-FileHash -Algorithm SHA256` 与 **SHA256SUMS.txt** 对照字节。校验值不证明发布者身份。[MIT 许可](LICENSE) · [权利说明](RIGHTS.md)
