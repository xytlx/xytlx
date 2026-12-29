# LXSampleBunting 0.1.0 · MCP 采样往返试验台

离线检查文本采样请求和回复的 ID，区分拒绝、错配、取消和超时。可用内置假客户端验证真实的 stdio 往返。[English](README.md)

## 双击使用

1. 用桌面版 Chrome 或 Edge 打开 **LXSampleBunting.html**。首次显示英文，右上角点 **简体中文**。点击 **运行模拟** 试用示例。无需安装或启动服务。
2. 编辑消息，可添加多条。清空“模拟回复”可原样回显最后一条消息，也可填写预期回复。选择客户端行为，尝试拒绝、能力缺失、错配、取消或超时。
3. 在步骤回放栏选择已完成步骤，或查看请求、响应、取消通知的 JSON。点击 **导出 JSON**，浏览器会保存 `sampling-trace.json`。再次编辑会清除当前记录，请先导出。

按 **Alt+/** 查找操作，回车聚焦首项，Esc 返回原位置。重置示例前会确认。切换语言保留输入，存储可用时仅记住手动选择的语言。

网页只模拟协议，回放时间已压缩。模拟回复不调用模型，不按令牌数裁剪。网页直接标记错配，实际服务忽略错误 ID 并等到正确回复或超时。

## 试跑真实的本机往返

准备 Node.js 22 或更高版本。解压 **LXSampleBunting-Adapter.zip**，在解压目录打开终端。使用源码时进入 `adapter`。无需安装其他包。

```sh
node mock-client.cjs --lang zh-CN
node mock-client.cjs --lang zh-CN --confirm --message "检查样本 BL-042" --reply "编号一致"
node mock-client.cjs --lang zh-CN --confirm --scenario refused
```

第一条模拟工具调用。第二条明确批准一次采样，假客户端启动本地服务并通过真实管道收发。查看输出的 `mode` 为 `live`、`status` 为 `matched` 且请求与回复 ID 一致。第三条演示拒绝。

使用自有离线客户端时，把命令配置为 `node`，参数为解压后 `main.cjs` 的绝对路径。默认只模拟。若要真实采样，启动参数须增加 `--allow-sampling`，客户端须声明采样能力，并逐次审批输入与结果。工具参数要同时指定 `mode: "live"` 和 `confirm: true`。详见[适配器说明](adapter/README.md)。直接启动服务后会等候标准输入。

## 限制与隐私

仅支持 MCP 2025-11-25 的文本采样和 stdio。新版本兼容性不作保证，参见 [SEP-2577](https://modelcontextprotocol.io/seps/2577-deprecate-roots-sampling-and-logging)。不会为第三方客户端增加能力或接入订阅、付费接口。第三方主机自行决定联网、记录和计费，请优先使用随附的离线假客户端。

网页不联网，关页后草稿丢弃。服务不持久记录消息。导出、复制、命令历史、终端输出和主机日志可能含原文，请使用虚构数据。首版卸载时关闭页面，停止客户端，移除其配置项和解压文件。自行保管导出文件。

## 构建与验证

解压 **LXSampleBunting-Source.zip**，进入版本目录，运行 `node build.cjs` 重建 HTML。运行 `node --test tests/core.cjs tests/adapter.cjs` 测试。桌面复验见[测试记录](docs/testing.md)。发行文件校验值见 **SHA256SUMS.txt**。

[MIT 许可](LICENSE) · [权利说明](RIGHTS.md)
