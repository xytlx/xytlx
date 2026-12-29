# LXResourceCairnlet 0.1.1 · MCP 资源双通道读取

**0.1.1**  在离线网页按 **Alt + /**，输入按钮或输入框名称，按回车即可定位。不会自动执行操作。按 Esc 返回。 支持系统的减少动画设置。


把选定的文本做成一个目录包。支持 MCP 资源的助手可以直接读取，只会调用工具的助手也能列出文档并读取相同的正文。

[English](README.md) · [测试记录](docs/testing.md) · [MIT 许可](LICENSE)

## 日常整理和预览

1. 双击 **LXResourceCairnlet.html**，不需要安装软件或启动服务。首次打开为英文，点右上角「简体中文」。可直接试用 6 份示例，或点「添加文件」批量选择 UTF-8 文本。首次导入会替换示例，后续导入追加到当前目录。
2. 选中文档，检查正文，按需修改资源名和 MIME 类型。重名时对照原文后改名。相同内容会提示，允许以不同名称保留。切换资源通道、工具通道或分段读取，即时预览请求与结果。「复制请求」会复制单行协议消息。
3. 点「导出 JSON」保存 catalog.json。搜索和分段读取只影响预览，**导出包含目录内所有文档的全文**。不想分享的内容应先移除。用「打开目录包」恢复旧包，普通 JSON 文档用「添加文件」。

网页只做本地预演。关闭或刷新前请导出，原始文件不变。仅在手动切换时尝试记住语言，存储不可用时仍可切换，偏好无效时回退英文。界面语言不改变文件名、正文、URI 或协议字段。

## 接入助手

解压 **LXResourceCairnlet-Adapter.zip**，确保客户端能找到 Node.js 20 或更高版本的 node 命令，无需安装依赖包。将 catalog.json 放到 main.cjs 旁边。在支持本机 stdio 的 MCP 客户端添加服务，命令填写 node，参数按下方顺序逐项录入。把两个示例路径替换成本机绝对路径。Windows 的 JSON 路径可用正斜杠。外层配置以客户端为准。

```json
{
  "command": "node",
  "args": ["/path/to/main.cjs", "--catalog", "/path/to/catalog.json"]
}
```

让助手先调用 `list_resources`，再用返回的完整 URI 调用 `read_resource`。工具描述和错误提示默认英文，可在参数末尾分别追加 `--lang` 和 `zh-CN`。协议字段、数据内容和网页语言相互独立。更新目录包后重启服务。源码目录可运行 `node adapter/main.cjs --catalog adapter/sample.json`。

## 验证两条通道

在解压后的适配器目录运行以下命令。终端等待输入是正常现象。日常使用由客户端直接启动。

```sh
node main.cjs --catalog sample.json
```

逐行输入以下消息，每行按一次回车。

```jsonl
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","clientInfo":{"name":"reader","version":"1"},"capabilities":{}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/call","params":{"name":"list_resources","arguments":{}}}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"read_resource","arguments":{"uri":"cairn://catalog/Field%20guide.md","offset":0,"limit":20}}}
{"jsonrpc":"2.0","id":4,"method":"resources/read","params":{"uri":"cairn://catalog/Field%20guide.md","offset":0,"limit":20}}
```

请求 2 列出 6 份文档。请求 3 的 `result.content[0].text` 和请求 4 的 `result.contents[0].text` 都应为 `# Silverpine Reserve`。如需原生枚举，输入 `{"jsonrpc":"2.0","id":5,"method":"resources/list","params":{}}`。关闭输入或按 Ctrl+C 停止。

## 范围与隐私

- 协议为 MCP stdio 2025-11-25。每条 UTF-8 输入消息最多 64 KiB。每页最多 32 份，原样传回 nextCursor 到 cursor，无下一页时省略。重启后游标失效。
- 默认全文。指定 offset 或 limit 时按 Unicode 码点计数，起点默认 0，长度默认 8192，可取 1 至 8192。组合字符可能占多个码点。原生分段参数是本程序的扩展，严格校验的客户端可用工具通道分段。列表大小按 UTF-8 字节计。
- 每包 1 至 1,024 份，单份不超过 256 KiB，含转义的完整 JSON 不超过 8 MiB。资源名 1 至 120 个码点，区分大小写，禁用路径、冒号、首尾空格、控制符、格式字符及单独的点或双点。URI 经 NFC 规范化和百分号编码。MIME 仅作标签，不验证正文语法。
- 服务只在启动时读取一个指定的本机常规 .json 文件。请选择可信本地目录，避免符号链接、网络盘或共享可写目录。不接收任意路径，不代理上游，不提供 prompts，不执行文档内容，不写文件或自动配置客户端。
- **目录包是明文，连接的客户端能读全部内容。** 分段不限制权限。网页和服务不发起网络请求，助手可能留存或外发所读资料。请仅选择有权分享的材料，将文档视为数据，谨慎处理其中的指令。
- 启动失败时用 sample.json 对照排查路径、权限和大小。若 URI 失效，重新列出资源。保留旧包和旧适配器可回退。停用时移除客户端中的服务条目并停止对应进程。

## 从源码复测

运行 `node build.cjs` 可用内建模块重建网页。运行 `node --test tests/core.cjs tests/adapter.cjs` 检查核心与真实进程。桌面浏览器测试另需 Playwright，见[测试说明](docs/testing.md)。
