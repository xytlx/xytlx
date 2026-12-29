# LXSeriesKestrel · 柱线混合图生成

**0.1.1**  在离线网页按 **Alt + /**，输入按钮或输入框名称，按回车即可定位。不会自动执行操作。按 Esc 返回。 支持系统的减少动画设置。 图例与曲线同时用颜色和线型区分。


把数量与趋势画在同一组分类上。两侧标明刻度和单位，柱形从零点起算，空值断线。日常制图只需一个离线网页，接入本机助手才需要适配器。

[English](README.md) · 0.1.1 · [MIT 许可](LICENSE)

## 日常制图

1. 在桌面浏览器双击打开 **LXSeriesKestrel.html**。首次为英文，点右上角 **简体中文**。用“载入示例”试画，或点“导入数据”粘贴带表头的表格，也可以选择本机 UTF-8 CSV、TSV 或 JSON 文件。
2. 在右栏核对横轴、每个系列的字段、柱形或折线、左轴或右轴及单位。普通表格导入时先给出建议映射，单位默认 `1`，即无量纲，请改为实际单位。切换到“数据表”可核对和修改数值。点击图例里的系列名切换显示，单独点“隐藏图例”只收起图例。
3. 点标题直接修改。用“导出 SVG”把可见图形下载到浏览器的下载位置。需要续改时用“保存配方”，下次通过“导入数据”打开 JSON。配方含所有数据、隐藏系列和图表设置。

网页无需安装、登录、联网或启动后台服务。仅在手动切换后尝试保存语言偏好，存储受限时只在本次有效。程序只提供 English 和简体中文，切换时保留原始数据、标题和单位。关闭或刷新会丢失未保存内容。程序不自动读剪贴板、不上传，导出物可能含敏感信息，分享前请检查。

## 表格和读图限制

- 支持 1–120 行、2–16 列，横轴字段以外可选 1–4 个不同系列。JSON 对象数组的每行须有相同字段。表头唯一且最多 48 字符，单元格可用单行纯文本、数字或 null，最多 160 字符，标题 72、单位 16，按 UTF-16 代码单元计。输入最多 512 KiB，行数据序列化后最多 520,000 字节。
- 数值用十进制，不含千位分隔符或百分号。4% 填数值 4、单位 %。非零绝对值支持 1e-9 到 1e12。空白和 null 留空，每个系列至少一个数值。同轴可见系列须使用同一单位。程序不转换单位。
- 横轴按输入顺序等距排列，多柱并排。两轴线性刻度独立，共用零点。曲线交叉不代表数值相等，同轴量级相差过大时小变化可能不明显。密集标签会间隔显示，过长会截短，显示名重复时用 # 加原始行号。完整值见数据表。
- 配方可选 `title`、`legend` 布尔值，每个系列可选 `hidden` 布尔值。至少保留一个可见系列。拒绝重复 JSON 键、无效控制字符、自定义代码和路径参数。SVG 对文字转义，不含脚本或外部资源。

## 手动接入本机助手

需要 Node.js 20 或更高版本。解压 **LXSeriesKestrel-Adapter.zip**，在支持 stdio 的 MCP 客户端里手动添加本地服务。命令填 `node`，第一个参数填解压后 `main.cjs` 的绝对路径。若希望工具描述、错误提示和 SVG 轴文字用中文，继续添加两个独立参数 `--lang` 和 `zh-CN`。默认英文，网页的语言选择不影响适配器。

源码根目录运行 `node adapter/main.cjs`，适配器解压目录运行 `node main.cjs`。服务等待标准输入，不会自行配置客户端、读取数据文件、保存用户内容或开放端口。客户端是否会把输入提交给模型由其自身设置决定。单次命令行制图可运行 `node main.cjs --render`，从标准输入送入一份完整配方 JSON 并结束输入，从标准输出获取 SVG。帮助用 `node main.cjs --lang zh-CN --help`。

协议版本为 2025-11-25。每行一个 UTF-8 JSON-RPC 消息，收到初始化响应后再发通知。下面为合成示例，最后一行的 `arguments` 对象也可单独保存成网页配方。

```jsonl
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"probe","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/list"}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"render_chart","arguments":{"x":"Month","data":[{"Month":"May","Sales":10,"Rate":2},{"Month":"Jun","Sales":20,"Rate":4}],"series":[{"field":"Sales","type":"bar","axis":"left","unit":"pcs"},{"field":"Rate","type":"line","axis":"right","unit":"%"}]}}}
```

第 3 号响应的 `result.content[0].text` 是完整 SVG 字符串。左轴两柱分别为 10 和 20 pcs，右轴两点分别为 2% 和 4%，图中有双轴提示。将解码后的字符串保存为 SVG。每条请求含协议外层不得超过 512 KiB。客户端可能截断较长输出。协议错误查看 `error`，制图错误查看 `result.isError`，修正后可在同一会话重试。

## 重建与测试

在解压后的源码根目录运行 `node build.cjs`，仅用 Node 内置模块即可重建同一份 HTML。核心和适配器测试也无需安装依赖。浏览器测试需要能加载 Playwright，并已安装相应浏览器。

```sh
node --test tests/core.cjs
node --test tests/adapter.cjs
node tests/browser.cjs "<LXSeriesKestrel.html 的绝对路径>" msedge
node tests/browser.cjs "<LXSeriesKestrel.html 的绝对路径>" chrome
```

详见[实测记录](docs/testing.md)和[权利说明](RIGHTS.md)。停用时关闭网页，移除自行添加的客户端条目并删除程序文件，请另行保留配方。
