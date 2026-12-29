# LXTraceSumac 0.1.1 · 助手性能分布与异常值分析

**0.1.1**  在离线网页按 **Alt + /**，输入按钮或输入框名称，按回车即可定位。不会自动执行操作。按 Esc 返回。 支持系统的减少动画设置。 两组分布采用不同色相。


比较已有的模型或工具调用记录，查出某个离群值来自哪次试验。[English](README.md)

## 日常使用

1. 双击 **LXTraceSumac.html**，首屏为英文。点击右上角 **简体中文** 即可切换。本机存储可用时会记住选择。页面使用合成示例，可直接切换延时与吞吐量试用。
2. 点击 **导入数据**，选择 UTF-8 CSV 或 JSON 文件，或粘贴下方内容。CSV 使用逗号分隔和唯一表头，带逗号、换行或双引号的字段须按 CSV 规则引用。JSON 使用扁平对象数组。长编号请用字符串。
3. 点击 **核对字段**，指定实验组与数值列。可选样本编号、单位与时间列。各字段对应不同列。点击 **开始分析**。发现映射有误可重新打开 **字段映射**。
4. 筛选组并排序。点击空心圆或表格编号，在右侧查看来源、围栏与该条记录的字段。重叠样本可用上一条、下一条逐一查看。按 Esc 返回。CSV 行号按记录起始物理行计算，包含表头。JSON 序号从 1 开始。编号缺失时按原始位置核对。
5. 在 **数据检查** 查看被排除的无效记录，在 **分组摘要** 查看并列值、常量和小样本。点击 **导出** 下载当前选择的独立 SVG、摘要 CSV 或离群索引 JSON。CSV 中可能被解释为公式的文本会加前导单引号。组名、编号、数值、时间等可能出现在导出中，分享前请检查。

```csv
group,id,value,unit
A,a,1,ms
A,b,2,ms
A,c,3,ms
A,d,4,ms
A,e,30,ms
```

## 解释与边界

每次只比较一种指标。混用单位时须映射单位列，再选一种单位，不自动换算。更换指标后需确认单位，未映射单位列时可重新设置单位标签。原始时间仅供回查。

每组升序排列，按从零开始的 (n − 1)p 在相邻值间做线性插值，p 分别为 0.25、0.5、0.75。四分位距 IQR = Q3 − Q1。只标记严格超出 Q1 − 1.5 IQR 至 Q3 + 1.5 IQR 的值。须端为围栏内含边界的最远实测值。并列值分别计数，IQR 为零时仍按同一规则处理。少于 5 条提示小样本。离群不代表失败，不能由此认定原因。

最多 1 MiB、10000 条记录、64 列、每次比较 60 组，每字段最多 256 个 UTF-16 代码单元。接受十进制零或绝对值在 1e−100 至 1e100 的数。输入与输出受 JavaScript 数值精度限制。以解析后数字的最短可往返十进制表示做整数缩放和围栏比较。图表保留六位有效数字，完整计算结果可查导出。

网页仅使用本机选择的文件或粘贴内容，不改原文件，不联网，不实际调用模型，不消耗模型额度。关闭或刷新会重置结果，替换前请先导出。语言存储不可用时仍可在本次切换。网页本身不需要 Node 或账户。

## 命令行与助手接入

完整解压 **LXTraceSumac-Adapter.zip**。需要 Node.js 20 或以上版本，无需安装 npm 包。在包含 `main.cjs` 的文件夹中打开 PowerShell。从源码使用时该文件夹为 `adapter/`。

```powershell
node main.cjs --lang zh-CN --help
'{"data":"group,id,value,unit\nA,a,1,ms\nA,b,2,ms\nA,c,3,ms\nA,d,4,ms\nA,e,30,ms"}' | node main.cjs --analyze
```

第二条命令通过标准输入接收一个 UTF-8 JSON 参数对象，输出统计报告。自己使用时，把 `data` 替换为 CSV 文本或扁平 JSON 对象数组。`--lang zh-CN` 切换帮助、工具描述和错误文案。参数名、输出键、问题代码与原始数据不翻译。需要记住语言时，把参数保留在本机启动命令或客户端设置中。服务不会在磁盘上写偏好文件。

接入助手时，在支持 MCP 2025-11-25 的客户端新增本地 stdio 服务。命令填写 `node`，首个参数填写解压后 `main.cjs` 的绝对路径。使用 `mcpServers` 的客户端可将下方条目合并到原有设置中，并替换路径占位符。Windows 路径在 JSON 中可使用正斜杠。若客户端找不到 Node，将命令改为 Node 可执行文件的完整路径。

```json
{
  "mcpServers": {
    "trace-sumac": {
      "command": "node",
      "args": ["<absolute-path-to-extracted-main.cjs>", "--lang", "zh-CN"]
    }
  }
}
```

重新连接后查找 `analyze_runs`。若要手动检查协议，可在解压目录运行 `node main.cjs --lang zh-CN`，逐行输入以下消息。等初始化响应返回后再发第二行通知。每条请求限一行 UTF-8 JSON，最多 2 MiB。结束时发送 EOF 或按 Ctrl+C。

```json
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"local-example","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/list","params":{}}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"analyze_runs","arguments":{"data":"group,id,value,unit\nA,a,1,ms\nA,b,2,ms\nA,c,3,ms\nA,d,4,ms\nA,e,30,ms"}}}
```

第 3 号请求的 `result.structuredContent` 与文本 JSON 应给出相同数据。Q1 为 2，中位数为 3，Q3 为 4，四分位距为 2。围栏为 −1 和 7，实际须端为 1 和 4。离群样本只有第 6 行的 e，数值为 30。初始化通知没有响应。

- `mapping` 可传 `{"group":"tool","id":"request","value":"duration","unit":"u","time":"timestamp"}` 覆盖自动映射。可选列传空字符串表示停用。
- `unit` 必须准确匹配单位。没有单位列时它只为数值加标签。`groups` 可传要比较的实验组名称数组。`sort` 支持 `median`、`iqr`、`name` 升序和 `count` 降序。
- `groups` 返回各组统计量及并列、小样本和常量标记。`lower`、`upper` 表示围栏，`low`、`high` 表示实际须端。`issues` 列出排除原因与行号，`excluded` 为筛掉的行数，`outliers` 提供样本证据。若 `isError` 为真，按提示修正参数后可直接重试。
- 只接受直接传入的数据，不接受路径，不自动配置客户端，不写用户资料。客户端可能另行记录消息或发送给模型，使用前请移除敏感字段。停用时仅移除该服务条目。

## 源码与复测

解压 **LXTraceSumac-Source.zip**，进入项目文件夹。运行 `node build.cjs` 重建网页，运行 `node --test tests/core.cjs tests/adapter.cjs` 复测核心与适配器。浏览器复测见[测试说明](docs/testing.md)。目标为 Windows 和 macOS 桌面浏览器。已测 Windows 上的 Chrome、Edge，未做 macOS 真机验证。首版没有旧格式迁移，更新前保留原始数据和旧版文件即可回退。采用 [MIT 许可](LICENSE)。
