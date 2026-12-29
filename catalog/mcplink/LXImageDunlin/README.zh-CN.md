# LXImageDunlin · MCP 图片结果提取

从已保存的 MCP 工具结果中提取原图，在编号灯箱内逐张检查、保存或连同来源清单打包。还可用独立的本机 MCP 服务将指定图片重新返回给客户端。

[English](README.md) · 0.1.0 · MIT

## 双击使用

1. 用桌面版 Chrome 或 Edge 双击打开 **LXImageDunlin.html**。无需安装和账号。首屏五张图标有 Sample，来自内置示例。点右上角“简体中文”即可切换。只在明确选择后记录语言，偏好无效时回退英文，存储不可用时仅本次生效。
2. 点“打开文件”或拖入 UTF-8 JSON、JSONL。也可点“粘贴 JSON”，粘贴 tools/call 返回值后选“提取图片”。可先试下方 3 × 2 像素样本。导入只替换视图，不改写原件。
3. 点缩略图或用 ← → 切换，点加减按钮缩放，滚动查看，点“适应”复位。展开大图后用 Esc 退出。错误时点“查看问题”，重新打开粘贴框可修正草稿。
4. “保存当前图片”保留原始字节。“全部保存为 ZIP”包含有效图片和 manifest.json，“导出清单”只取清单。文件位置以浏览器下载设置为准。垃圾桶按钮清除当前结果和草稿。
5. 按 Alt + / 查找操作，回车聚焦，Esc 取消。只有英文和简体中文，切换时保留当前工作。

```json
{"content":[{"type":"image","mimeType":"image/png","data":"iVBORw0KGgoAAAANSUhEUgAAAAMAAAACCAIAAAASFvFNAAAAHUlEQVR4nGNQ9cqfsvMes4Yvw/Q9D9m0A0pn7QcAS9oIBTHIse4AAAAASUVORK5CYII="}]}
```

## 格式、顺序和限制

支持含 content 的工具返回值、含 result.content 的响应、由这两类对象组成的 JSON 数组，或每个非空行一个对象的 JSONL。只检查 type 为 image 的块。只剩文件名、网址或 Markdown 提示时无法还原图片。不会追踪外部引用。

每次最多 16 MiB UTF-8 输入、4096 条记录、100 个图片块。单图解码后最多 8 MiB、单边 8192 像素、1600 万像素。累计检查最多 4800 万像素，已读取合法尺寸但后续校验失败的图片也占用额度。超限时拆分原始记录再试。

仅接受静态 PNG、JPEG 和 WebP。mimeType 必须为对应的 image/png、image/jpeg 或 image/webp。data 使用标准 base64，按要求补齐填充，不带空白或数据网址前缀。不支持动画、SVG 或部分非常规编码。程序检查文件特征、结构与尺寸，PNG 另验区块校验值和解压后的扫描行结构。网页版额外调用浏览器实际解码，服务端对 JPEG 和 WebP 做结构校验。

清单保留图片原序号（含被拒位置）、记录号、可确定时的 JSONL 行号、内容块位置（含文本块）、文件名、类型、尺寸和字节数。序号均从 1 起，界面代码路径下标从 0 起。数组和跨行对象的行号为空。问题记录列在 issues 中。清单不含图像数据、输入文件名及无关文本。

## 可选的 MCP 服务

解压 **LXImageDunlin-Adapter.zip**，保持文件在同一目录。用 Node.js 22 或以上版本，在支持 stdio 的客户端新增命令 `node`，唯一参数填解压后 main.cjs 的绝对路径。重载客户端，调用 `dunlin_images`。source 传入原文字符串，language 可设为 zh-CN。先获取清单，再传相同原文和 indices 数组（如 [1,3]）重发指定图片。详见[服务配置与完整调用样例](adapter/README.md)。

## 隐私和复测

页面只读取主动选择、拖入或粘贴的数据。程序不联网、不要求登录。导出保留原图元数据，客户端可能存储或转发数据，也可能不把图片交给模型。请只使用有权处理的记录和可信客户端。更新时替换 HTML，回退时打开保留的旧副本即可。

源码目录运行 `node build.cjs` 重建单文件，再用 `node --test tests/core.cjs tests/adapter.cjs` 复测核心与服务。详见[测试记录](docs/testing.md)与[权利说明](RIGHTS.md)。
