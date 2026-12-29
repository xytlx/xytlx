# LXModelStarwort 0.1.1 · 本地模型内存试算

**0.1.1**  在离线网页按 **Alt + /**，输入按钮或输入框名称，按回车即可定位。不会自动执行操作。按 Esc 返回。 支持系统的减少动画设置。


下载模型前，输入已有的权重和缓存数据，比较不同上下文与并发方案的剩余空间、缺口和每路上下文上限。

[English](README.md) · [测试记录](docs/testing.md) · [许可](LICENSE)

## 日常使用

1. **双击 LXModelStarwort.html**，用新版桌面 Chrome 或 Edge 打开。无需安装或启动服务器。首次为英文，点右上角“简体中文”切换。先在三个虚构示例中拖动上下文滑尺，或直接输入词元数并调整并发路数。
2. 点“新建方案”填写自己的数据。首次新建会替换尚未修改的整组示例。改过的示例会保留。点“复制方案”后改名，改变一项参数即可对照。点列表行返回该方案。垃圾桶按钮会在移除前要求确认。
3. 填写运行前可用空间、固定开销和安全预留。确认不计的开销才填 0。下面列出了权重和缓存的输入方式。“查看算式”可核对每一项。输入不完整或超范围时不能导出，请修正或删除对应方案。
4. 点“导出 JSON”，在下载目录中查看输入、来源标记、计算假设和结果。点“导入”可读回报告或下方的 cases 对象，文件上限 512 KiB。工具重新计算结果，确认后才替换列表，可取消。关闭或刷新前请导出。保留旧文件和报告可回退。

![英文界面的三个合成示例](docs/preview.png)

## 假设与隐私

1 GiB 为 1,073,741,824 字节，1 GB 为 1,000,000,000 字节。切换单位时按新单位解读现有数值，请对应填写。实际字节字段始终使用字节。权重只计一次，各路等长且缓存独立线性增长，另加固定开销，并保留安全空间。拆分时，比较条按带符号余量最小的池显示。

结果不能保证实际可运行、速度或峰值。额外缓冲、非线性缓存、共享缓存、卸载产生的重复副本、模型长度限制及其他进程均可能改变结果。程序不扫描设备、不加载模型、不推荐硬件。

界面只提供 English 和简体中文。浏览器允许时仅保存主动选择的语言。偏好无效时回到英文，无法存储时仍可在本次使用中切换。输入保存在当前页面内存中，按需读取所选文件和下载结果。无账号、遥测、联网或特殊权限。切换语言后，输入、文件名、JSON 键和状态代码保持原样，说明文字使用所选语言。命令行和 MCP 每次启动默认英文。

## 命令行与接入助手

日常使用只要打开网页。接入助手或批量调用才需要 Node.js 20 及以上版本。解压 **LXModelStarwort-Adapter.zip** 并保留同目录的文件，在该目录打开 PowerShell。源码包中对应目录是 `adapter/`，无需安装依赖。

```powershell
node main.cjs --help
node main.cjs --lang zh-CN --help
node main.cjs --schema
Get-Content -Raw -Encoding UTF8 ./example.json | node main.cjs compare
Get-Content -Raw -Encoding UTF8 ./example.json | node main.cjs compare --lang zh-CN
```

macOS 终端可执行 `node main.cjs compare < example.json`。复制一份示例再修改数值。命令行从标准输入接收一个 UTF-8 JSON 对象，错误时退出码为 2。把网页导出的文件用于 CLI 或工具调用时，仅保留顶层的 `cases` 字段。网页也可直接导入下面的内容。

```json
{"cases":[{"name":"Lake","mode":"gpu","unit":"GiB","budget":8,"fixed":1,"reserve":1,"weights":{"bytes":4294967296},"cache":{"bytesPerToken":131072},"context":4096,"sessions":2,"uncertainty":0}]}
```

Lake 的 4 GiB 权重只计一次，缓存共 1 GiB，固定开销 1 GiB，实际计入 6 GiB。另留 1 GiB 安全空间，计划占用为 7 GiB。`results[0]` 中的 `remainingBytes` 为 1073741824，`maxContext` 为 8192，`status` 为 `within`。上下文改为 8193 时，缺口为 262144 字节。

### 手动接入 MCP

1. 在支持本地 stdio 的客户端中添加服务器。命令填 `node`，第一个参数填解压后 `main.cjs` 的绝对路径。如果客户端找不到 Node，请在命令中指定该可执行文件的完整路径。下例适用于采用此 JSON 结构的客户端。替换示意路径，Windows 也可以写正斜杠。去掉最后两个参数即可使用英文。
2. 保存设置并在客户端重新连接，确认出现 `compare_memory`，传入上面的对象并核对数值。由客户端启动本地进程。工具不会安装后台服务或改写配置。
3. 也可以执行 `node main.cjs`，逐行输入下面的协议消息，收到初始化响应后再发第二行。启动后等待输入时没有提示属于正常现象。编号 3 的响应含 `result.structuredContent.results` 及内容相同的文本。关闭标准输入即可结束。

```json
{
  "mcpServers": {
    "LXModelStarwort": {
      "command": "node",
      "args": [
        "/absolute/path/to/main.cjs",
        "--lang",
        "zh-CN"
      ]
    }
  }
}
```

```jsonl
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"local-test","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/list"}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"compare_memory","arguments":{"cases":[{"name":"Lake","mode":"gpu","unit":"GiB","budget":8,"fixed":1,"reserve":1,"weights":{"bytes":4294967296},"cache":{"bytesPerToken":131072},"context":4096,"sessions":2,"uncertainty":0}]}}}
```

协议为 [MCP 2025-11-25](https://modelcontextprotocol.io/specification/2025-11-25/basic/transports)，支持 ping。协商时返回所支持的版本，由客户端决定是否接受。每行协议输入或整份 CLI 输入最多 65,536 字节。工具输入错误返回 `isError`，协议格式错误返回 JSON-RPC 错误。服务端不联网、不探测硬件、不按输入读取文件、不记日志、不配置客户端。助手客户端可能按其自身设置转发数据，避免提供敏感内容。

### 输入和结果

- 1 至 32 个方案，每个名称为 1 至 64 个单行字符。数值用 JSON 数字。可用空间 `budget` 大于零，固定开销 `fixed` 和安全预留 `reserve` 非负，三者按 GiB 或 GB 填写，上限均为 1,000,000 个所选单位。
- `mode` 可填 `gpu`、`cpu`、`unified` 或 `split`。拆分时主预算归 GPU，另加 `"cpu":{"budget":12,"fixed":1,"reserve":2,"weightPercent":40,"cachePercent":25}`，明确 CPU 权重和缓存百分比，各为 0 至 100，余下分给 GPU。
- 权重三选一。实际字节 `{"bytes":4294967296}`，所选单位的大小 `{"size":4}`，或总参数量与有效位宽 `{"parameters":8000000000,"bits":4.5}`，相乘后除以 8 得字节。位宽范围 0.01 至 128。字节总数和参数个数均为正安全整数。
- 每词元缓存用正数 `bytesPerToken`。也可输入 `{"measuredBytes":1073741824,"tokens":4096,"sessions":2}`，按实测**缓存本身**的总字节除以每路词元数和实测路数。测量应对应相同模型和运行条件。
- `context` 和 `tokens` 为 1 至 2,147,483,647 的整数，`sessions` 为 1 至 4096 的整数。`uncertainty` 为 0 至 99 的百分数，权重与缓存同步增减，固定开销和预留保持不变。上下界用于比较假设，不能解释为置信区间。
- `pools` 按内存池输出基准、低开销、高开销三组字节数。`usedBytes` 不含预留，`plannedBytes` 包含预留。`remainingBytes` 为带正负号的余量，`shortfallBytes` 为缺口或零。汇总取各池最小余量。每路上限按可用空间扣除权重、固定开销和预留，除以每词元缓存与并发路数的乘积后向下取整，各池取最小值。某池无缓存增长且固定用量放得下时，按输入上限计算。零表示无法再容纳一个词元。
- `maxContextLow` 是高开销下的保守上限，`maxContextHigh` 是低开销下的上限。状态 `within` 为预算内，`edge` 为基准恰好用尽且区间不超限，`uncertain` 为有可能超限，`over` 为按最低开销仍有缺口。显示数值会舍入，临界情况请核对字节。计算使用 JavaScript 解析后的数字对应的十进制表示，避免输入超过其精度的多余位数。

## 源码与验证

解压 **LXModelStarwort-Source.zip**，进入其中唯一的目录。执行 `node build.cjs` 由共享计算核心、图标、许可和网页源文件重建单页。运行 `node --test tests/core.cjs tests/adapter.cjs` 验证计算和真实进程。这两步只需 Node.js 20 及以上版本。单独运行[网页测试](docs/testing.md)需预先提供 Playwright 和桌面浏览器。

MIT 许可。独立实现和兼容说明见 [RIGHTS.md](RIGHTS.md)。
