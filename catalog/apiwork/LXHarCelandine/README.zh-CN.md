# LXHarCelandine · 请求结果转网络档案

将已保存的 HTTP 结果离线转换为默认脱敏的 HAR 1.2，并用瀑布图检查各条请求。可另存遗漏报告。程序不抓包、不重放，也不会访问输入中的网址。

[English](README.md) · [MCP 服务设置](adapter/README.md) · [测试记录](docs/testing.md)

## 使用步骤

1. 用桌面浏览器双击打开 **LXHarCelandine.html**。不需要安装插件、启动服务器或登录账号。首次为英文，在右上角选 **简体中文**。有示例标记的内容是演示记录。
2. 选择 **打开文件** 导入 UTF-8 文本，或在 **编辑或粘贴** 中替换原文并点击 **预检记录**。编辑框会显示未经脱敏的原文。取消会放弃草稿。导入成功后会替换当前会话，磁盘上的原文件不受影响。
3. 在 **已跳过** 中逐行检查原因，必要时编辑后重试。点击 **导出 HAR** 下载全部可用请求，再点击 **下载遗漏报告** 保存 JSON。筛选不改变导出范围。没有可用记录时仍可保存报告。

Alt+/ 打开操作查找，Enter 聚焦匹配项，Esc 返回。网页只在本机保存明确选择的语言。存储不可用时仍可切换，刷新后恢复英文。关闭页面后不保留草稿。下载和复制受浏览器设置影响。

## 输入格式

支持单个 JSON 对象、对象数组，或每个非空行一个对象的 JSONL。上限为 UTF-8 2 MiB、2,000 条记录。厂商专用结果需先映射到下面的格式。多余字段会忽略。

```json
{
  "method": "GET",
  "url": "https://shop.example/v1/books?sort=title",
  "headers": { "Accept": "application/json" },
  "startedDateTime": "2026-06-18T09:41:12.140Z",
  "durationMs": 120,
  "timings": { "connect": 20, "send": 5, "wait": 83, "receive": 12 },
  "httpVersion": "HTTP/2",
  "response": {
    "status": 200,
    "headers": [{ "name": "Content-Type", "value": "application/json" }],
    "body": "[]"
  }
}
```

| 字段 | 规则 |
| --- | --- |
| method、url | 合法 HTTP 方法，最多 32 个字符。完整 HTTP(S) 网址，最多 8,192 个字符、128 个查询项。网址会按标准 URL 规则规范化。 |
| startedDateTime | 真实日期时间，年份 1000–9999，精确到秒，可含 1–3 位小数，须有 Z 或 ±HH:MM 时区。 |
| response.status | 100–599 的整数。HTTP 错误状态也可正常导出。 |
| durationMs、timings | 提供总耗时或 send、wait、receive 三个实测分段。单位为毫秒，非负有限值，最长 24 小时。可选 blocked、dns、connect 计入总量，ssl 已含在 connect 中。若同时提供总耗时与分段，两者相差不得超过 0.0000001 毫秒。 |
| headers、response.headers | 可选。单行字符串映射或 name/value 对象数组，后者可保留重复字段。每侧最多 128 个，名称最多 256 个字符。 |
| body、response.body | 可选字符串。结构化正文请先序列化为文本。 |
| httpVersion | 可选。双方共用 HTTP/1.0、HTTP/1.1、HTTP/2 或 HTTP/3。 |

下面的 JSONL 会得到一条可用记录。第二行缺少开始时间，会出现在遗漏报告中。

```
{"method":"GET","url":"https://shop.example/store","startedDateTime":"2026-06-18T09:41:12Z","durationMs":136,"response":{"status":200}}
{"method":"POST","url":"https://shop.example/cart","durationMs":18,"response":{"status":201}}
```

报告的 index 对 JSON 从 1 编号，对 JSONL 使用原始行号。entry 对应 log.entries 中从 0 开始的位置。报告列出错误、脱敏数量及耗时来源。损坏的 JSON 数组整体报错。JSONL 逐行检查，坏行不影响其他行。

## 解读和隐私

- 缺失开始时间，或既无耗时又无完整分段时，跳过该项。前期准备包括 blocked、dns、connect。条纹表示只有总耗时。为满足 HAR 必填数值格式，wait 承载总量，send 和 receive 用 0 占位。这些值不能视为实测分段，详见 _timingSource 和 timings.comment。
- 默认隐藏所有头字段值、查询参数值与正文，移除网址中的凭据、片段及无等号的查询内容。不重建 Cookie。**主机名、路径、字段名和时间仍可能暴露隐私，分享前请检查。**
- 编辑或重新打开文件会取消保留正文的选项。明确开启后，HAR、条目预览与复制结果会含原始正文，遗漏报告不含正文。已提供的响应文本按 UTF-8 字节计长，即使正文隐藏也保留长度。未知大小记为 -1。缺失协议版本、状态描述、媒体类型和重定向地址留空。不解析二进制，不还原页面，也不推测抓包信息。不同查看器对未知值的处理可能有差异。
- 只处理有权使用的记录。网页只读取主动选择的文件。MCP 客户端会收到原始输入与结果，也可能保留日志。服务不按传入路径读取文件或发出请求。

## MCP 和复测

解压 **LXHarCelandine-Adapter.zip**，按 [服务说明](adapter/README.md) 配置本地 stdio。服务、构建和测试需要 Node.js 22 或更高版本。在源码目录执行以下命令，浏览器测试须有可用的 Playwright、Chrome 和 Edge。

```
node build.cjs
node --test tests/core.cjs tests/adapter.cjs
node tests/browser.cjs "HTML 文件绝对路径" chrome
node tests/browser.cjs "HTML 文件绝对路径" msedge
```

0.1.0 为首版。升级时保留旧文件，回退时重新打开旧版即可。[MIT 许可](LICENSE) · [权益说明](RIGHTS.md)
