# LXStreamJacana 0.1.0 · 双向接口会话包

把已有 WebSocket 帧和 gRPC 记录整理成可复用的离线示例。按会话查看收发方向、时间和异常，拼接片段，导出后可重新打开。回放只改变本地画面。

[English](README.md) · [MCP 适配器](adapter/README.md) · [测试记录](docs/testing.md)

## 开始使用

1. 保存 **LXStreamJacana.html**，用新版桌面浏览器双击打开。网页无需安装、账号、服务器或 Node.js。首次为英文，点右上角 **简体中文** 切换，点 **English** 切回。
2. 先试左侧标注的示例数据。点击帧，在右侧查看遮盖后的记录。时间图从左到右以秒计时，上方圆点为发出，下方方块为接收，线长按记录字节数的对数缩放。下方滑块逐帧定位。播放键只在本机回放，带数字的三角图标跳到下一处异常。
3. 把起止帧设为 2、6，点 **添加片段**。切换另一会话再加一段。点 **预览合并** 按队列次序查看，按 × 移除片段。重新选择原会话可继续添加。按 Alt+/ 查找操作，回车定位，Esc 返回。
4. 点 **导出** 下载全部遮盖后的会话或仅保存合并片段。分享前复查文件。两种文件都可以用 **导入日志** 重开。刷新页面会回到示例，请提前导出。
5. 要处理自己的数据，点 **导入日志**，选一个 UTF-8 文件，或粘贴下列两行，再点 **载入会话**。成功后替换当前会话和片段，读取失败可原地修改或取消。源文件保持不变。

```jsonl
{"session":"bay","protocol":"WebSocket","ts":100,"direction":"send","payload":{"op":"watch"}}
{"session":"bay","ts":820,"direction":"recv","data":{"level":12},"metadata":{"unit":"m"}}
```

## 格式与回放

可导入单条 JSON、JSON 数组、JSONL、含 frames 或 records 数组的对象、含 sessions 数组的对象（每项含 id 和 frames），以及本工具导出的会话集。外层字段提供默认值，逐帧字段优先。headers、metadata 和 trailers 为对象时合并顶层字段。一次导入一个文件，可在一个文件内放多个会话。

| 字段 | 用途 |
| --- | --- |
| session | 字符串或数字，按文本归组。也识别逐条记录的 sessionId、streamId、callId、connectionId，缺省归为 default。请使用无敏感信息的不同编号。 |
| direction | 发出用 out、send、request、C2S，接收用 in、recv、response、S2C。也识别 dir 和 flow。未知方向保留并标记。 |
| ts | 毫秒数或含时区的 ISO 时间。也识别 timeMs、timestamp、time。显式毫秒差 deltaMs 优先。 |
| protocol、method、event、payload、data、metadata、headers、trailers、status、error | 可选字段，请先解码。其他字段随遮盖后的记录保留。 |

输出格式为 jacana/1。sessions 按首次出现排序，每项含 id 与 frames。各帧保留遮盖后的 record、来源 source、从 1 起算的原序号 index、direction、timeMs、带正负号的 deltaMs、片段起点 cut、实际等待 waitMs、累计回放时间 offsetMs 和标记 flags。保持会话内输入顺序。片段开头、缺失或负时差等待为零，时差仍保留原值或 null。合并输出为一个名叫 reel 的会话。重新导入会重新计算派生时间和异常标记。

浏览器繁忙或多帧同时到达时，回放高亮可能跨帧。可用逐帧按钮核查。异常识别覆盖常见状态码、错误字段、未知方向、时间缺失和倒退，业务自定义错误需自行判断。

## 权限和限制

- 仅在本地读取选择或粘贴的日志，按操作下载文件。不联网、不执行请求、不读取接口客户端私有库。仅在浏览器允许时保存手动选择的语言。
- 常见认证字段、键值头、Bearer 和 Basic 凭据、常见查询令牌和网址中的登录信息会被替换为 [REDACTED]。可能出现误遮盖或漏检。请在分享前逐项检查自定义字段、标识符、编码内容、自由文本和个人信息。只处理有权使用的记录。
- 输入与紧凑输出各限 2 MiB，最多 5,000 帧、200 个会话、100 个片段。会话编号最长 160 个 UTF-16 单元，嵌套深度受限。超限时按会话拆分。长整数标识建议使用字符串。无需抓包，不解码二进制流，不提供第三方客户端原生集合转换。
- **LXStreamJacana-Adapter.zip** 是可选的 MCP 服务。需要 Node.js 22 及以上版本和可信的本地 stdio 客户端。解压至独立目录后按[接入说明](adapter/README.md)配置。客户端可能记录或传输输入，请预先清理敏感内容。
- **LXStreamJacana-Source.zip** 含源码、测试和网页。SHA256SUMS.txt 用于核对三个文件。更新前保留旧版网页和已导出数据。需要回退时重新打开旧版并导入备份。

在源码目录运行 `node build.cjs` 重新生成网页，运行 `node --test tests/core.cjs tests/adapter.cjs` 复测。构建和这两组测试只使用内置模块。[浏览器复测步骤](docs/testing.md)另列。采用 [MIT 许可](LICENSE)，详见[权利说明](RIGHTS.md)。
