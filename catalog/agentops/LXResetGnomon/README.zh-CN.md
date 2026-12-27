# LXResetGnomon · AI 额度重置到期日历

手动登记各项服务的重置券和限流恢复时间，查看本地倒计时、剩余可用窗口，导出日历提醒。[English](README.md)

## 日常使用

1. 双击 **LXResetGnomon.html**，用桌面版 Chrome 或 Edge 打开即可离线使用。首次显示英语，可点右上角“简体中文”。无须启动命令行或安装 Node。
2. 先看“示例清单”，也可直接在“新增记录”中选“重置券”或“限流恢复”。输入服务名称，同一服务的多张券可用标签区分。每次添加只进入“我的清单”。
3. 核对录入时区，如 `Asia/Shanghai` 或 `+08:00`。点日期按钮选择时刻，或输入 `2027-01-05 09:00`。也能直接粘贴 `2027-01-05T01:00Z`，自带时区优先。未知时刻留空。点“添加到我的清单”。
4. 大时钟优先显示最近的失效时间。下方时间带显示未来 24 小时，菱形、方形和圆形分别表示失效、生效和恢复。列表倒计时对应每条记录的下一个事件。六小时内将失效的券会突出显示。选择“失效优先”按未来期限排列，点“全部”查看时间缺失的记录。打开详情可核对原始时刻、编辑、删除、标为已用或改回未用。
5. **关闭前点“保存清单”，确认 JSON 已下载。** 下次点“导入清单”重开。替换前可取消，请先备份旧清单。网页只在本机存储可用时记住明确选择的语言，未下载的记录仅保留在当前页面。
6. 点“导出日历”，核对清单名称和所有未来事件，选择是否提前提醒，下载 .ics 后在日历应用中手动导入。导出不受列表筛选影响。重复导入可能产生重复事件。修改清单不会自动更新已导入的日历记录，提醒能否触发取决于日历应用。

网页不联网、不读取账号、不代用重置券、不自动恢复任务。恢复时刻只供届时核实。倒计时取决于设备时钟。若日历开启了云同步，导入记录可能上传至相应服务。请勿在标签中填写密钥或敏感信息。

## 通过命令行或助手使用

要接入助手，先安装或使用已有的 Node.js 20 及以上版本。解压 **LXResetGnomon-Adapter.zip**，在解压目录打开终端。源码用户进入 `adapter` 文件夹。不需要安装 npm 依赖或输入密钥。

1. 运行 `node --version` 核对版本。用 `node main.cjs --lang zh-CN --help` 查看中文帮助。省略语言参数或传入无效语言时使用英语。
2. 运行下面两条命令，分别查看 JSON 排程和 ICS 文本。示例时间是固定的，正式导入前请换成你的实际时间。

```sh
node -e "process.stdout.write(JSON.stringify(require('./example.json')))" | node main.cjs schedule --lang zh-CN
node -e "process.stdout.write(JSON.stringify(require('./example.json')))" | node main.cjs calendar --lang zh-CN
```

3. 在支持本地 stdio 的 MCP 客户端添加服务。命令填 `node`，第一个参数填解压后 `main.cjs` 的绝对路径，保留同目录下的 `core.cjs`。若客户端找不到 Node，就把命令换成 Node 可执行文件的完整路径。使用下列配置格式的客户端可替换其中的路径占位符，Windows 路径可用正斜杠。需要中文时在参数数组末尾追加 `"--lang", "zh-CN"`。该设置只影响当前进程的说明、错误提示和日历标题，JSON 键名和状态码保持不变。

```json
{
  "mcpServers": {
    "LXResetGnomon": {
      "command": "node",
      "args": ["<absolute-path-to-main.cjs>"]
    }
  }
}
```

4. 保存并重新连接。客户端应能发现 `quota_schedule`、`quota_calendar` 两项工具。直接运行 `node main.cjs` 或从源码根目录运行 `node adapter/main.cjs` 时，会静默等待协议输入。由客户端负责握手和初始化完成通知。服务提供 2025-11-25 版本。
5. 让助手使用 `example.json` 的内容作为参数调用排程工具。初始化完成后的单行请求示例如下。

```json
{"jsonrpc":"2.0","id":2,"method":"tools/call","params":{"name":"quota_schedule","arguments":{"now":"2027-01-01T00:00Z","entries":[{"id":"credit-1","service":"Atlas","kind":"reset","startsAt":"2026-12-31T22:00Z","expiresAt":"2027-01-01 09:00+08:00"},{"id":"wait-2","service":"Northstar","kind":"recovery","recoverAt":"2027-01-01T00:30Z"}],"alarmMinutes":10}}}
```

结果中 `structuredContent.rows` 的第一项是剩余 1800 秒的 `wait-2`，第二项是剩余 3600 秒的 `credit-1`。换用 `quota_calendar` 后返回日历文本，应含 `DTSTART:20270101T003000Z`、`DTSTART:20270101T010000Z` 以及提前 10 分钟提醒。没有未来事件时返回空文本。

## 输入规则与限制

- 命令行一次读一个 UTF-8 JSON 对象，MCP 每行读一条消息，上限均为 256 KiB。适配器不读用户文件、不写日历、不自动配置客户端。助手本身可能保存或发送参数，请避免敏感标签。
- 必须提供基准时间 `now` 和 `entries` 数组。日常排程请将当前准确时刻作为基准。可在网页保存的清单副本顶层添加 `now` 及可选的 `alarmMinutes`。原始文件请保留给网页导入。
- 最多 200 条记录。每条有唯一 `id`（1 至 64 个英文字母、数字、下划线或短横线）、服务名 `service`、类型 `kind` 和可选标签 `label`。服务名及标签都是非空单行文本，各限 80 个 UTF-16 单元。
- `reset` 对应 `startsAt`、`expiresAt` 和可选布尔值 `used`。限流恢复类型 `recovery` 使用 `recoverAt`。未知时刻省略，不填 null。禁止多余字段。
- 时间精度为整秒，可带 .000。支持 2000–2099 年和最大 ±14:00 偏移。地区时区取决于运行环境的时区库，夏令时重复钟点请提供明确偏移。不存在的时间会被拒绝。
- 可用窗口含生效时刻，不含失效时刻。缺少任一端时，剩余可用时长未知，仍可对已知未来边界排程。已用券不再生成事件。返回值按下一事件排序，本地时刻采用服务运行主机的时区。
- `alarmMinutes` 可填 0 至 10080 整分钟，省略或 0 关闭提醒。ICS 以 UTC 记录所有未来的生效、失效和恢复时刻。UID 取决于记录 ID 和事件类型。跨清单请保持 ID 唯一。

## 构建与测试

源码压缩包同时提供完整网页和分离源文件。进入源码根目录运行以下命令，无需下载运行库。

```sh
node build.cjs
node --test tests/core.cjs tests/adapter.cjs
```

[浏览器测试及环境记录](docs/testing.md) · [许可与兼容性说明](RIGHTS.md) · [MIT 许可](LICENSE)

这是首版。更换程序前备份 JSON，回退时用对应页面打开匹配的备份。日历中的事件需另行管理。
