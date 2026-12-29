# LXProcAgave · MCP 残留进程对照

**0.1.1**  在离线网页按 **Alt + /**，输入按钮或输入框名称，按回车即可定位。不会自动执行操作。按 Esc 返回。 支持系统的减少动画设置。


对比会话关闭前后的两份脱敏进程快照，找出仍存在的工具进程，查看内存变化、原宿主关联与需要人工确认的证据。

[English](README.md) · [适配器说明](adapter/README.md) · [测试记录](docs/testing.md) · [MIT 许可](LICENSE)

## 日常使用

1. 双击 **LXProcAgave.html**。无需安装、管理员权限、网络或账号。首次以英文打开，点击右上角 **简体中文**。首页是合成示例。
2. 点击“疑似残留”筛选，再点进程行查看原父进程、启动时刻、会话标记和复核建议。点“显示全部”恢复列表。可切换“服务汇总”“整树合计”，也可在未筛选进程树底部切换参照快照。
3. 选“导入快照”，左右各选一个 UTF-8 文件或粘贴数据。填写前一份快照中的宿主 PID、已结束会话的代号和工具名，多个名称用逗号分隔。点“开始对照”。有错时可原地修正。点“修改范围”可重新查看这一对输入。
4. 点“导出 JSON”，在浏览器下载记录中找到报告。即使当前有筛选，报告仍包含全部脱敏行、判定依据和复核清单。分享前再检查敏感信息。原文件不变。

内置样例中，两条候选合计 416 MiB，所有进程的 RSS 总和却减少了 86 MiB。前者反映候选在后一次采样中的占用，后者还包含已退出和新增进程的变化。“缺少父进程”与其他分类可重叠，请勿将各类数值相加。

## 自己准备两份快照

从已获准使用的进程监视器或现有报告中手动整理。先记录会话关闭前的一次，再等待正常退出所需时间后记录一次。两次应为同一台电脑、同次开机、同一时钟、相同 PID 命名空间和采样范围。保留宿主、目标工具及其间的父进程。排除路径、参数、命令行、环境、密钥、账号和机器标识。只复制下列字段。

| 字段 | Windows | POSIX 环境 |
| --- | --- | --- |
| captured | 整份快照的采样时间 | 全表统一的采样时间 |
| pid、ppid | ProcessId、ParentProcessId | PID、PPID |
| started | CreationDate 转为带时区的 ISO 时间 | 完整启动日期、时刻和时区 |
| name | Name，仅可执行文件短名称 | 仅可执行文件短名称 |
| rss、unit | WorkingSetSize，单位 B | 核对来源说明，常驻集常以 KiB 记录 |
| project | 可选的手工会话标记 | 同一规则 |

Windows 选择工作集字节数，不要用峰值或仅专用工作集。POSIX 表格若标明每块 1,024 字节，单位填 KiB。缺少父 PID、完整启动时刻或单位时，请先获取字段完整的报告。只给确认属于该会话的进程填 project，两次用同一个代号。未知就省略。可对照 [Windows 字段说明](https://learn.microsoft.com/en-us/windows/win32/cimwin32prov/win32-process) 和 [Linux 进程表列说明](https://man7.org/linux/man-pages/man1/ps.1.html)。

下面两段可分别粘贴到左右输入框。宿主填 `10`，会话填 `bay`，工具填 `ink-mcp`。

**before.json**

```json
{
  "captured": "2026-05-01T12:05:00Z",
  "processes": [
    {
      "pid": 10,
      "ppid": 0,
      "started": "2026-05-01T12:00:00Z",
      "name": "host",
      "rss": 30,
      "unit": "MiB",
      "project": "bay"
    },
    {
      "pid": 21,
      "ppid": 10,
      "started": "2026-05-01T12:00:00Z",
      "name": "ink-mcp",
      "rss": 12,
      "unit": "MiB",
      "project": "bay"
    }
  ]
}
```

**after.json**

```json
{
  "captured": "2026-05-01T12:15:00Z",
  "processes": [
    {
      "pid": 21,
      "ppid": 10,
      "started": "2026-05-01T12:00:00Z",
      "name": "ink-mcp",
      "rss": 16,
      "unit": "MiB",
      "project": "bay"
    }
  ]
}
```

可核对 PID 21 保留，增长 4 MiB，后一次未见父进程。总量从 42 MiB 降至 16 MiB。若第二次没有进程，仍要给出采样时间，processes 填空数组。

也可用 TSV。以下第一份快照以制表符分隔，表头顺序固定，最后一列可省略。每行重复同一采样时间。

```text
captured	pid	ppid	started	name	rss	unit	project
2026-05-01T12:05:00Z	10	0	2026-05-01T12:00:00Z	host	30720	KiB	bay
2026-05-01T12:05:00Z	21	10	2026-05-01T12:00:00Z	ink-mcp	12288	KiB	bay
```

## 数据边界与结果含义

- 每份最多 1,000 行。网页每侧最多 1 MiB。CLI 与 MCP 每条完整消息最多 1 MiB，接收 JSON 对象。
- 时间含秒和时区，使用 Z 或 +08:00 等偏移，秒后最多三位小数。前后保留相同精度，第二次须更晚。PID 为唯一的 32 位无符号正整数，根进程的父 PID 可用 0。RSS 填整数，每行最多 4 TiB，单位限 B、KiB、MiB 或 GiB。
- 工具名 1 至 32 个，区分大小写。名称和标记限 64 个字符，以字母、数字或下划线开头，可含组合标记、内部空格及 `._+@-`。不接收多余字段。
- 以 PID 与启动时刻联合识别。“已结束”只表示后一次未见此身份。PID 复用时旧身份计为已结束，新身份计为新增。时间精度不足、跨重启和不完整采样都可能影响结论。成环的父链和启动晚于子进程的父连接会在汇总前断开。
- 候选须同时满足身份保留、工具名匹配、两次标记一致、原父链能追溯至所选宿主。中间父进程标记冲突时降为证据不足。仅见普通 node 或缺失父进程无法认定残留。请核实其他会话是否共享工具，留足退出时间后再次取样。
- 总量包含所有输入行。服务按名称合并，整树按各时点的根身份合并，重新挂接会改变归组。表格条形按当前可见行统一缩放，网页显示四舍五入的 MiB，报告内存合计和差额为字节。共享页可能重复计算。无法证明泄漏、实际可释放内存或文件访问轨迹。
- 程序不枚举、启动或结束真实进程，不修复宿主。网页仅尝试保存明确选择的语言。浏览器禁止存储时仍可在本页切换。关闭前请导出报告，重开恢复合成示例。删除本地文件即可停用。0.1.1 无需数据迁移，保留旧副本可回退。

## 可选的 CLI 和助手接入

日常对照只需网页。需要批处理或连接助手时，完整解压 **LXProcAgave-Adapter.zip**。使用已有的 Node.js 20 或更高版本，在解压目录中运行以下命令。若使用源码，则进入 adapter 子目录。

```text
node main.cjs --help --lang zh-CN
node main.cjs example | node main.cjs compare
node main.cjs example | node main.cjs compare --lang zh-CN
```

CLI 的 compare 从标准输入接收下文 params.arguments 中的单个对象并输出一份 JSON 报告。[适配器说明](adapter/README.md) 提供读取自选文件的示例。直接运行 `node main.cjs` 会静默等待 MCP 消息。源码根目录的等价入口为 `node adapter/main.cjs`。

在支持 MCP 2025-11-25 的客户端手动添加本地 stdio 服务，命令填 node，参数填解压后 main.cjs 的绝对路径，整条路径作为一个参数。若客户端使用以下格式，可将条目合并到原配置，替换示例路径。Windows 可用正斜杠。不要覆盖其他服务。

```json
{"mcpServers":{"LXProcAgave":{"command":"node","args":["/absolute/path/to/main.cjs"]}}}
```

需要中文时再依次加两个参数 `--lang`、`zh-CN`。适配器每次启动默认英文，与网页偏好独立。报告字段、状态代码和用户输入保持不变，说明和复核建议随语言切换。确认工具列表出现 compare_snapshots 后传入示例对象。客户端可能保留或转发数据，请先核查其配置。

手动协议样例每行一条 JSON，等待初始化响应再发第二行。

```jsonl
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"check","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/list"}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"compare_snapshots","arguments":{"before":{"captured":"2026-05-01T12:05:00Z","processes":[{"pid":10,"ppid":0,"started":"2026-05-01T12:00:00Z","name":"host","rss":30,"unit":"MiB","project":"bay"},{"pid":21,"ppid":10,"started":"2026-05-01T12:00:00Z","name":"ink-mcp","rss":12,"unit":"MiB","project":"bay"}]},"after":{"captured":"2026-05-01T12:15:00Z","processes":[{"pid":21,"ppid":10,"started":"2026-05-01T12:00:00Z","name":"ink-mcp","rss":16,"unit":"MiB","project":"bay"}]},"host":10,"session":"bay","tools":["ink-mcp"]}}}
```

应得 `result.structuredContent.summary.candidates = 1`、`candidateBytes = 16777216`、`total.delta = -27262976`。文本客户端可读取相同内容。错误输入可修正后重发。

## 从源码复测

解压 **LXProcAgave-Source.zip**，进入版本目录。构建只用 Node 内建模块，重新生成独立 HTML。最后两条浏览器测试需要另备 Playwright 和本机对应浏览器，将路径替换为实际文件路径。

```text
node build.cjs
node --test tests/core.cjs
node --test tests/adapter.cjs
node tests/browser.cjs "/absolute/path/to/LXProcAgave.html" msedge
node tests/browser.cjs "/absolute/path/to/LXProcAgave.html" chrome
```

测试在临时目录新建隔离配置。可选 AXE_PATH 指向本机 axe-core 脚本，CAPTURE_DIR 指向已有目录以保存三张截图。详见[实测记录](docs/testing.md)。
