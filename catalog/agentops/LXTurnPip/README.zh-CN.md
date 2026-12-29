# LXTurnPip｜Agent 完成提醒器

**0.1.1**  调整了窗口颜色，保留原有文件和偏好设置。


一轮任务结束时播放一次短提示音。可以设定音量、安静时段和防重复间隔，接入前就能用示例无声验证。接入后可以关闭设置窗口。

[English](README.md) · 0.1.1 · Windows 11 x64 · [MIT 许可](LICENSE)

![英文设置窗口与事件模拟器](docs/preview.png)

## 开始使用

解压 `LXTurnPip-Windows-x64.zip`，双击 `LXTurnPip.exe`，也可以直接使用单独的 EXE。右上角可切换简体中文。需要系统自带的 .NET Framework 4.8 或兼容的较新 4.x 版本和默认音频输出。无需管理员权限、账号、联网、安装或常驻服务。程序未签名，使用前请核对来源和 SHA256SUMS.txt。

1. 选择“完成”，点“运行模拟”。“重复”模拟同一轮连续两次到达时第二次的结果，“未知”模拟不支持的事件。模拟按当前界面设置判断，既不发声，也不影响实际去重记录。
2. “试听提示音”会在允许时播放一次 240 毫秒的短音。初始音量为 35%，建议从较低音量开始。静音、零音量和安静时段对试听同样有效。图中显示压缩后的振幅包络。程序不改系统音量。
3. 安静时段预填 22:00 至次日 07:00，默认关闭。按本地 24 小时制 HH:mm 输入，含开始时刻，不含结束时刻。结束时间更早表示跨夜，启用时起止时间不能相同。防重复间隔默认为 15 秒，范围 0 到 300 秒，0 表示关闭。
4. 点“保存设置”或按 Ctrl+S，后续事件才使用这些更改。“还原”恢复上次保存的值，关窗丢弃未保存的修改。首次或语言偏好无效时使用英文，只有手动选择 English 或简体中文才会立即记住语言。无法写入时仍可在当前窗口切换。

## 手动接入

点“手动接入”查看可选中的示例。确认客户端支持 [Codex notify 协议](https://developers.openai.com/codex/config-advanced/#notifications) 后，自行编辑 `config.toml`。先保留原条目，在所有分节标题前仅保留一条顶层 `notify`。将示例路径换成程序的完整路径，使用正斜杠。

```toml
notify = ["C:/Tools/LXTurnPip.exe", "--notify"]
```

重启客户端。每个事件由宿主启动一次程序，并在末尾附加一个 JSON 参数。仅当顶层字符串 `type` 精确等于 `agent-turn-complete` 时才判断能否发声。一轮结束并不保证任务成功。程序不读写客户端配置、不执行传入内容、不安装钩子、不监视会话。客户端是否支持该接口由宿主决定。参数过长可能在程序启动前就被 Windows 拒绝。

移动程序后记得更新路径。停用时删除新增条目或恢复原条目，再重启客户端。卸载时先停用，关闭程序并移除解压文件，可按需删除本地设置目录。

## 命令行

在程序目录用 PowerShell 7.3+ 和默认 Windows 参数传递方式运行。管道可接收图形程序的 UTF-8 输出。

```powershell
.\LXTurnPip.exe --lang zh-CN --help | Out-String
.\LXTurnPip.exe --lang zh-CN --dry-run --notify '{"type":"agent-turn-complete","thread-id":"demo","turn-id":"1"}' | Out-String
```

`--lang en` 或 `--lang zh-CN` 只影响本次调用。`--dry-run` 使用独立的去重文件，全程无声。也可以省略 `--notify` 直接传入单个 JSON 参数。请使用合成数据测试。输出首词是固定状态码。

| 退出码 | 含义与处理 |
| --- | --- |
| 0 | 已播放、模拟、拦截或忽略，具体看状态码。 |
| 2 | 参数或 JSON 无效。使用单个对象，顶层键不可重复，提供的标识应为字符串，嵌套深度最多 32 层。 |
| 3 | 播放失败。检查 Windows 音频设备，等待防重复间隔过去，或使用“试听提示音”。 |
| 4 | 存储或锁定失败。检查写入权限，关闭其他写入进程并重新保存。去重文件损坏时，关闭所有实例后先将该文件移到别处。 |

## 隐私与限制

程序离线运行。进程查看工具或宿主日志可能显示 JSON 参数。程序不回显或保存提示词、回复、工作目录或原始标识。`%LOCALAPPDATA%/LXTurnPip` 仅保存设置、明确选择的语言、去重文件 recent、模拟文件 simulation 和相应空锁文件。去重键取自线程和轮次标识的 SHA-256 摘要。缺少轮次标识时按线程分组，两者都缺少时合并为一组。

符合条件的事件在播放前占用去重名额，播放失败后立即重试也可能被拦截。每个去重文件最多记录 1,024 个有效摘要及 UTC 时间。过期记录在下次成功写入时清理。容量满或存储不可用时，程序保持无声并返回错误。系统报告播放成功仍可能遇到扬声器静音。调整系统时钟可能影响时段和记录过期判断。

## 构建与测试

在可信源码目录中使用 Windows PowerShell 和系统自带的 Framework 编译器。构建脚本接受 `-Exe` 指定输出文件。测试使用独立的临时设置、合成事件和内存音频。详见[测试记录](docs/testing.md)和[权益说明](RIGHTS.md)。

```powershell
powershell.exe -NoProfile -NonInteractive -STA -ExecutionPolicy RemoteSigned -File .\build.ps1
powershell.exe -NoProfile -NonInteractive -STA -ExecutionPolicy RemoteSigned -File .\tests\verify.ps1 -Exe .\LXTurnPip.exe
```
