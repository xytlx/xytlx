# LXIconWaxbill · MCP 图标清单制作

将自有 PNG 转成内嵌图标声明，检查明暗效果，修正已有 MCP 图标清单。支持离线使用。[English](README.md)

![桌面明暗对照工作台](docs/preview.png)

## 双击使用

1. 用新版桌面 Chrome 或 Edge 打开 **LXIconWaxbill.html**。网页无需安装、联网、账号或 Node.js。首次为英文，点击右上角「简体中文」切换。
2. 点击「导入 PNG」或拖放文件。第一次导入会替换示例，后续 PNG 会追加。也可以选择「导入 MCP JSON」，粘贴后导入。多个工具会提示选组，每次导入 JSON 都会替换清单，可撤销。
3. 逐行选浅色、深色或通用。通用会省略 theme。选中条目后可移动、替换、移除。「新增尺寸」按原比例生成更小的同主题副本。点击尺寸轨按目标像素宽度查看，再用「适应」放大检查边缘。轨道上的缩略图有显示上限，画布下方标注源尺寸。
4. 在「逐项报告」中复核字段大小写、MIME 和尺寸修正。替换地址或损坏的文件，修正无效主题，移除同尺寸同主题的重复项。错误全部解决后才能导出。点击「保存报告」下载含来源名称和诊断的 icon-report.json。
5. 「导出 JSON」会下载 mcp-icons.json。将其中的 icons 字段放入 serverInfo 或工具声明。预览缩短了 Base64，「复制」提供完整片段。剪贴板不可用时可手动复制。可重新导入下载的文件核对结果。

按 Alt+/ 搜索操作，Enter 将焦点移到目标，Esc 返回。顶部有使用指南。内存中最多保留 12 步撤销，请在关闭或刷新页面前导出。

## 输入、边界和隐私

支持 icons 数组、含 icons 的对象、serverInfo、单个工具、工具列表和带 result 包装的响应。一次处理一组，只输出 icons 配置片段，其他字段不会写入结果。明暗预览优先选择匹配主题的图标，缺少时使用通用图标，并在该组内选择最接近的宽度。MCP 客户端可能采用不同规则或忽略图标。

每组最多 24 张非交错静态 PNG，每张最多 256 KiB，宽高各 1 至 1024 像素，单次输入或编码后的清单上限 2 MiB。检查签名、分块边界、CRC、受支持的头部、压缩扫描行、滤波类型和索引调色板引用。以上为本工具限制，不能代替完整 PNG 规范验证。动画或交错图像需先重新导出。仅接受规范 Base64，不抓取远程地址，不覆盖原始文件。

请使用有权分享的素材。原图嵌入会保留字节和元数据，缩小副本会重新编码。本机只记住显式选择的语言，浏览器负责下载和剪贴板操作。网页没有遥测、后台服务或外部素材。

## 使用 MCP 服务

将 **LXIconWaxbill-Adapter.zip** 完整解压到独立目录。准备 Node.js 22 或更新版本。在支持 stdio 的 MCP 客户端中新增服务，命令填 `node`，唯一参数填 main.cjs 的绝对路径。源码包中对应 adapter/main.cjs。重新连接，调用 **lxiw_icons**。输入含 src 或 base64 的 icons，或将原 MCP JSON 作为 document。传入 language 为 zh-CN 获取中文诊断。多工具用从 0 开始的 group 选择含图标的组。参阅[适配器指南与可运行示例](adapter/README.md)。服务校验字节、规范化声明，交互预览和缩放由网页完成。

## 构建与复测

解压 **LXIconWaxbill-Source.zip**，在其顶层源码目录使用 Node.js 22+ 执行以下命令。前三条无需外部包。网页测试需要 Node 可找到 Playwright 且已安装对应浏览器。请替换示例路径。

```sh
node build.cjs
node --test tests/core.cjs
node --test tests/adapter.cjs
node tests/browser.cjs "/实际绝对路径/LXIconWaxbill.html" chrome
node tests/browser.cjs "/实际绝对路径/LXIconWaxbill.html" msedge
```

0.1.0 为首个本地版本。使用前可对照 SHA256SUMS.txt 校验。停用时关闭页面、移除客户端配置后删除解压文件即可。参阅[测试记录](docs/testing.md)、[权益说明](RIGHTS.md)和 [MIT 许可](LICENSE)。
