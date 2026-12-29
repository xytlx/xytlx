# LXBudgetTansy 上下文窗口装箱助手

把系统消息、整轮对话和附件控制在给定的 token 预算内。工具调用与结果成组保留。导出前可以逐项检查哪些内容被省略及其原因。

[English](README.md) · 0.1.0 版 · [MIT](LICENSE)

## 双击开始

双击 **LXBudgetTansy.html**，用现代桌面浏览器打开即可。单文件离线运行，无需安装程序、启动服务器或登录。首次显示英文，选择右上角的「简体中文」即可切换。切换保留当前工作。

1. 先试内置示例。点击行查看完整消息和附件。把第 02 轮固定后，剩余空间应从 878 变成 304 个 token。示例计数仅用于演示。
2. 选择「导入 JSON」，粘贴消息数组、下方方案或选择本机 UTF-8 JSON 文件。点击「应用」才会替换当前工作区。格式有误时保留原方案和草稿。可「撤销导入」一次，或用「编辑输入」调整消息、附件及计数。
3. 填写「窗口总量」和「回复预留」。点击图钉来选择系统消息和必留轮次。最新一轮过大时也可能被跳过，请按需固定并核对「未纳入」。
4. 选择「查看输出」，复制或保存 JSON。默认的 `messages.json` 包含可复用的 `messages` 数组。「完整报告」另含取舍原因、计数和附件信息。报告用于核查，请保留输入原件以便重新装箱。

按 **Alt+/** 查找操作，**Enter** 聚焦，**Esc** 返回。

## 试算方案

```json
{
  "window": 100,
  "reserve": 30,
  "fixedSystems": [1],
  "requiredTurns": [2],
  "messages": [
    {"role": "system", "content": "Use metric units.", "tokens": 10},
    {"role": "user", "content": "Review the old log.", "tokens": 25},
    {"role": "assistant", "content": "There was a gap in May.", "tokens": 25},
    {"role": "user", "content": "Draft a checklist.", "tokens": 20}
  ],
  "attachments": [
    {"turn": 2, "name": "scope.txt", "text": "Visit six sites.", "tokens": 15}
  ]
}
```

系统消息和第 2 轮连同附件共占 45 个 token，回复预留 30，余下 25。第 1 轮共需 50，因此整轮未纳入。把窗口改为 74 后，必留内容连同预留超出 1 个 token，导出将暂停。

## 输入与取舍

| 字段 | 规则 |
| --- | --- |
| `window`、`reserve` | 整数。网页导入纯消息数组或未给窗口时，窗口默认 4,096，预留默认 1,024。显式给出窗口时，未填预留按 0 处理。 |
| `messages` | 可在开头放若干 `system` 消息。每条 `user` 开始新一轮，后续 `assistant` 和 `tool` 归入该轮。正文为纯文本，可选 `name` 和 `tokens`。 |
| `fixedSystems` | 开头系统消息的编号，从 1 开始。默认全选，取消固定会排除该系统消息。 |
| `requiredTurns` | 必留的用户轮次编号，从 1 开始。默认为空。 |
| `attachments` | 每项提供从 1 开始的 `turn`、名称 `name` 和 `text` 或 `tokens`，也可两者都填。文本在用户消息副本末尾追加两个换行、方括号包裹的名称、换行和正文。仅填 token 数会预留容量，需另行附上原件。 |

调用工具的助手消息可用空值 `content: null` 并给出 `tool_calls`。每项包含唯一字符串 `id`、类型 `function` 和含 `name` 及字符串 `arguments` 的 `function` 对象。紧接着每个调用都要有一条 `tool_call_id` 匹配的工具结果。并行结果可以乱序返回。配对不全时会拒绝导入。详见[示例](web/sample.json)。

先扣除预留和必留项，再从新到旧尝试整轮纳入。放不下的轮次直接跳过，保留原有顺序输出。缺口按尝试纳入该轮时的剩余量计算。该策略可能留下间隔，需自行检查跨轮依赖。必留项超限时可取消部分固定、调低预留或增加窗口。

显式 `tokens` 为含格式开销的非负整数。缺失时用 **≈** 标识估算。每条缺失计数的消息加 4 个 token，再分别估算正文、名称、工具 ID 和序列化的调用数组。每 4 个 ASCII 字符或每个其他 Unicode 码点约计 1，逐段向上取整。附件估算含分隔符和文件名。请用目标模型的分词器核验，并给请求模板与工具定义留空间。程序不探测模型、计算显存、生成回复或解析二进制文件。

上限为 2,000 条消息、500 个附件、每条助手消息 128 次调用、名称或 ID 各 256 个字符、每项 token 数 10 亿。窗口必须为正。输入文件或粘贴文本不超过 2 MiB，标准化紧凑 JSON 不超过 1 MiB。请先把其他字段或多模态内容转换成上述格式。

## 可选的 MCP 服务

1. 解压 **LXBudgetTansy-Adapter.zip** 到单独目录，保留同级的 `main.cjs` 与 `core.cjs`。执行 `node --version` 确认 Node.js 为 22 或更新版本。
2. 在支持本地标准输入输出的 MCP 客户端中新建服务，命令填写 `node`，参数填解压后 `main.cjs` 的绝对路径。支持 `mcpServers` 的客户端可以合并以下条目。把占位符换为实际路径，JSON 路径使用正斜杠。第二个参数让服务使用中文，去掉后默认英文。

```json
{
  "mcpServers": {
    "lx-budget-tansy": {
      "command": "node",
      "args": ["<解压后 main.cjs 的绝对路径>", "--lang=zh-CN"]
    }
  }
}
```

3. 重新连接，选择 `budget_tansy_pack`，把前面的试算方案作为工具参数。预期占用 45、剩余 25，输出两条消息。检查 `ok`、`omitted` 和 `references`。详见[服务说明](adapter/README.md)。

## 隐私、升级与复测

网页仅按选择读取本地文件。复制和下载由用户触发。浏览器存储可用时仅记住手动选择的语言，刷新会恢复示例。服务通过标准输入输出通信，不联网、不要求凭据、不记录输入、不按附件名读取磁盘。MCP 客户端可能按自身设置处理或发送结果，使用前请核查敏感内容。

升级前保留旧网页和服务目录。整套替换后重启客户端即可，回退时恢复旧副本。无需迁移或后台常驻。

在源码目录执行 `node build.cjs` 和 `node --test tests/core.cjs tests/adapter.cjs`。浏览器复验方法和环境见[测试说明](docs/testing.md)。另见[权利与兼容说明](RIGHTS.md)。
