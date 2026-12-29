# LXChainTern 0.1.1 串联拉取请求排程

**0.1.1**  在离线网页按 **Alt + /**，输入按钮或输入框名称，按回车即可定位。不会自动执行操作。按 Esc 返回。 支持系统的减少动画设置。


用已有的拉取请求（PR）清单查看分支依赖，比较合并和关闭的后果，列出需要改向的目标分支。全部推演在本地完成。

[English](README.md) · [适配器说明](adapter/README.md) · [实测记录](docs/testing.md)

## 日常使用

1. 双击 **LXChainTern.html**，用现代桌面浏览器打开。网页单独可用，无需安装 Node.js、登录或联网。首次打开显示英文，在右上角选“简体中文”。
2. 首屏为 7 个合成示例。选中 #184，点“模拟合并”。#185、#186 的目标均从 sync-core 改为 main，只有已批准的 #185 进入可合并批次。点“改为关闭”可比较阻塞结果，点“撤销”可回到原图。
3. 点“编辑请求”。手填时点“新建列表”，填好每项后点“添加到 JSON”。也可直接粘贴数组或点“打开 JSON”。点“应用计划”载入，错误会留在编辑区，可修改重试。“恢复当前计划”能找回当前工作区的内容。
4. 选中图上的站点或右侧条目查看前置项和阻塞原因。“导出计划”可保存 Markdown 说明或 JSON 计划。下次在编辑窗口打开 JSON 即可重放。关页或刷新前请保存。

只在本机记录明确选择的语言。切换保留计划和编辑区，存储失效或偏好无效时重开回到英文。标题、仓库、分支、JSON 键名和状态代码保持原有语言。Markdown 的说明文字随当前语言切换。

## 输入和结果

UTF-8 JSON 上限 1 MiB。下面的对象可用于三个入口，删去 steps 可查看起始状态。

```json
{"prs":[{"repo":"orbit/relay","number":11,"head":"sync","base":"main","review":"approved"},{"repo":"orbit/relay","number":12,"head":"ui","base":"sync","review":"approved"}],"steps":[{"id":"orbit/relay#11","action":"merge"}]}
```

- prs 含 1–100 个请求。网页和命令行也接受直接输入数组。每项填写 repo（owner/repository）、正整数 number（最大 2147483647）、head（来源）和 base（目标），分支名各限 128 个字符。仓库和编号的组合不能重复。
- 可选 title 最长 240 个字符。分叉仓库请写 headRepo。state 可填 open、merged、closed，默认 open。draft 为布尔值。review 可填 approved、changes_requested、pending，缺少结论视为待审查。
- dependsOn 可填至多 16 个同仓编号或 team/app#17 形式的完整编号。roots 可列 1–24 个可信根分支，统一替换默认的 main、master、develop、trunk。steps 按先后填写完整 id 和 action，操作为 merge 或 close。
- 网页和命令行兼容部分 GitHub 字段。可用 head.ref、base.ref、base.repo.full_name、head.repo.full_name、state、draft、merged 或 merged_at，也可用 repo、headRefName、baseRefName、isDraft 和 reviewDecision。缺少仓库时请补 repo。来源仓库被删除时补 headRepo。MCP 使用上面的标准字段。
- 实线按同一仓库中的唯一分支名匹配，虚线代表额外前置条件。分支区分大小写，仓库标识统一小写，根分支优先。只有分支关系会引起改向。图中保留原始连线，行内显示建议目标。重名、跨仓、缺失依赖和环请人工核对。
- 右侧按依赖层排序，同层按仓库和编号排序，包含历史和受阻项。环及其下游不编号。nodes 中的 prerequisites 和 unmet 分别为前置项与未满足项。next 为满足先决条件、审批通过且非草稿的开放项。review 为前置已满足、仍待审查的项。retargets 和 history 给出改向和操作影响。
- 导出计划保存规范化字段和步骤，大文件会精简可重算的结果。未识别的原始元数据不会保留，请另存原始导出文件。关闭无法满足依赖。请自行复核冲突、分支保护、CI 和改向后的审批有效性。工具不读取远程堆栈，不执行合并、变基、推送、改分支或发消息。

## 命令行与接入助手

仅在需要命令行或助手时下载 **LXChainTern-Adapter.zip**。完整解压，在解压目录打开终端，需已有 Node.js 20 或以上。运行 `node main.cjs --lang zh-CN --help` 查看中文帮助。PowerShell 可直接运行以下命令。

```powershell
'{"prs":[{"repo":"orbit/relay","number":11,"head":"sync","base":"main","review":"approved"},{"repo":"orbit/relay","number":12,"head":"ui","base":"sync","review":"approved"}],"steps":[{"id":"orbit/relay#11","action":"merge"}]}' | node main.cjs plan
```

在 plan 后追加 `--markdown --lang zh-CN` 可得到中文报告。命令行默认英语，语言参数只在此次进程生效。服务不会沿用网页的语言设置。

在助手的本地 MCP 设置中手动添加 stdio 服务，命令填 node，第一个参数填解压后 main.cjs 的绝对路径。将下面的占位符替换为实际路径，路径可使用正斜杠。客户端的配置键可能不同。

```json
{"mcpServers":{"lxchaintern":{"command":"node","args":["<ABSOLUTE_PATH_TO_MAIN.CJS>"]}}}
```

需要中文工具描述和错误提示时，在参数数组末尾分别加上 `"--lang"` 和 `"zh-CN"`。保存后重连，选择 plan_stack，传入上面的对象即可。正常接入由客户端处理握手。手动验证时运行 `node main.cjs`，逐行输入以下消息，等初始化返回后再发第二行。第二行是通知，无回复。

```jsonl
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"local-check","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/list"}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"plan_stack","arguments":{"prs":[{"repo":"orbit/relay","number":11,"head":"sync","base":"main","review":"approved"},{"repo":"orbit/relay","number":12,"head":"ui","base":"sync","review":"approved"}],"steps":[{"id":"orbit/relay#11","action":"merge"}]}}}
```

最后一次调用在 structuredContent 和文本块中返回同一计划。应见 next 为 orbit/relay#12，且 #12 的目标建议由 sync 改为 main。无效工具输入返回 isError。协议版本为 2025-11-25，仅支持标准输入输出，每行上限 1 MiB。无需令牌，不接受文件路径参数，不更改客户端配置。助手本身可能将输入和结果发至外部，使用前请核对其隐私设置。导出文件可能包含私有分支信息，请检查后再分享。

## 源码和核验

解压 **LXChainTern-Source.zip**，在源码根运行 `node build.cjs` 可重建网页，运行 `node --test tests/core.cjs tests/adapter.cjs` 可复测核心和适配器。浏览器测试见 [实测记录](docs/testing.md)。用 SHA256SUMS.txt 核对附件。本次为首版，后续升级时可并列保留旧版以便回退。采用 [MIT 许可](LICENSE)。
