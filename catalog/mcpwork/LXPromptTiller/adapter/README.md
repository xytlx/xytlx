# LXPromptTiller adapter 0.1.1

Serve one local LXPromptTiller JSON pack to a compatible Model Context Protocol (MCP) host over stdio. Requires Node.js 20+ with no additional modules to install. Keep main.cjs and core.cjs together.

## Set up by hand

1. In the workbench, export your pack. Check every included template. Only offer material you trust and have permission to share.
2. Extract the adapter. In the host's local stdio server settings use `node` as the command. Supply the full path to `main.cjs` and the full path to your pack as **two separate arguments**. If the host cannot locate Node, choose the full path to the Node executable. No shell command string is required.
3. In a host with prompt support, list templates and supply values to get one. After editing the pack, restart the adapter. It reads the selected file once. A terminal launch waits quietly for JSON-RPC input. Close stdin or press Ctrl+C to stop.

For a manual check, put the unchanged gallery export beside the script and run the following commands in that directory. Run the last command after the help commands.

```text
node main.cjs --help
node main.cjs --lang zh-CN --help
node main.cjs LXPromptTiller.json
```

Send one JSON object per line. The initialized notification receives no reply.

```jsonl
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"LocalExample","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"ping"}
{"jsonrpc":"2.0","id":3,"method":"prompts/list"}
{"jsonrpc":"2.0","id":4,"method":"prompts/get","params":{"name":"gallery-guide","arguments":{"work":"The Blue Room","audience":"new visitors","note":"Use a gentle voice."}}}
```

## Supported subset

- Handshake versions 2024-11-05, 2025-03-26, 2025-06-18 and 2025-11-25. Unknown handshake versions receive 2025-11-25 for the client to accept or decline. Also supports 2026-07-28 `server/discover` and requests with version, client information and capabilities in `params._meta`.
- `prompts/list` returns a single page of metadata. `prompts/get` takes a template name and a string-to-string arguments object. It returns ordered user/assistant text messages. No change notifications, tools, resources, HTTP listener, model calls, automatic client setup or host UI integration.
- One UTF-8 JSON object per line, up to 1 MiB. Protocol messages only on stdout. Help and startup errors go to stderr. A missing or invalid pack exits with status 2. Malformed requests can be corrected on the same connection. Omitted optional fields expand to empty text. Unknown, duplicate and missing required arguments are rejected.
- Supply a local regular file in `LXPromptTiller/1` format. No directory scanning or file references inside prompts. The host can read all templates via calls. Never embed secrets in message bodies or descriptions. A host might forward the result to another service.
- Use `--lang en` or `--lang zh-CN` for help and diagnostics. Invalid preferences fall back to English. Keep the flag in the manual command for repeat use. No preferences are written by the adapter.

## 简体中文

先导出 JSON，再解压适配器。需 Node.js 20+，请将 main.cjs 和 core.cjs 放在一起。宿主选择本地 stdio，命令填 `node`，将脚本和 JSON 的完整路径分别作为两个参数。想看中文帮助，运行 `node main.cjs --lang zh-CN --help`。如需持续使用中文，手动保留该参数。程序不写配置。

直接启动会安静等待协议输入。上面的示例逐行发送，每行一个 JSON 对象。可用 Ctrl+C 停止。只在启动时读取指定的本地模板包，改包后需重启。缺少文件或格式有误时退出码为 2。每行和每个包均限 1 MiB。参数值须为文本，缺失必填项、重名或未知项会报错，可在同一连接上改正重试。

宿主需要支持提示模板的列举和取用。只提供有序的用户、助手文本消息，无法替代宿主选择器。没有联网服务、模型调用或自动配置，不会打开模板内的路径。宿主可以取用包内全部模板，向其他服务发送前请检查内容和权限。

MIT © 2026 xytlx. See LICENSE.
