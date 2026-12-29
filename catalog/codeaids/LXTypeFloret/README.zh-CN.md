# LXTypeFloret · 从配置生成精确类型

**0.1.1**  在离线网页按 **Alt + /**，输入按钮或输入框名称，按回车即可定位。不会自动执行操作。按 Esc 返回。 支持系统的减少动画设置。


从严格 JSON 生成 TypeScript 类型声明，按字段提取实际出现的取值，减少开发者和助手手工维护的类型清单。

[English](README.md) · 0.1.1 · [MIT](LICENSE)

## 日常使用

1. 双击 `LXTypeFloret.html`。桌面浏览器会显示合成示例。无需安装、登录、联网或启动服务。首次界面为英文，右上角可切换简体中文。
2. 点“打开 JSON”，也可以在输入区全选后粘贴配置。点字段树的 `mode`，或输入 `$.agents[*].mode` 并回车。上方会对照宽泛类型和真实取值。
3. “复制类型”只复制精确的 `SelectedValue` 类型别名。右下角“复制”和“保存 .d.ts”会使用当前精度，包含根声明和已选非根路径的别名。浏览器拒绝剪贴板权限时，直接按 Ctrl+C 或 ⌘C 复制选中的文本。

两个别名同时存在时，可以用 `import type { Config, SelectedValue } from "./Config"` 导入。类型名与现有代码冲突时可改名。更改配置后应重新生成。类型不会修改编译器或校验运行时数据。

## 如何判断结果

- “精确”保留字面量，“宽泛”显示基础类型。只读元组保留顺序和长度。数组模式把记录合并为 `ReadonlyArray`，缺失字段带 `?`，可能允许样例中未出现的字段组合。两种模式下属性均只读。空数组分别生成 `readonly []` 和 `ReadonlyArray<never>`。
- `$` 为根，`.key` 访问普通键，`["a.b"]` 访问带点的键，`[0]` 取首项，`[*]` 取数组各项。提取字符串数组的取值请用 `$.modes[*]`。不支持过滤、表达式、文件路径或递归操作符。
- 缺失字段不计入取值，显式 `null` 会保留。空数组上的通配选择得到 `never`。选中多条对象记录会合并字段。预览会高亮相同字面量，其他位置的同值也可能亮起。单栏文本超过 60,000 字符时显示纯文本。
- 仅接受无 BOM 的严格 UTF-8 JSON。拒绝注释、重复键、尾逗号、表达式、非安全整数，以及转为有限 JavaScript 数字再输出最短十进制表示后数值发生变化的小数。十进制往返相同不表示二进制存储绝对精确。长编号请加双引号。格式化会统一空白、数字写法和数字键顺序。
- 最多 40 层容器、10,000 个值，配置限 262,144 个 UTF-16 码元，选择器限 2,048 个码元，选取文件限 1 MiB。类型名以大写英文字母开头，最长 64 位，可含英文字母、数字和下划线。保留名为 `SelectedValue` 和 `ReadonlyArray`。

## 接入助手

只有接入助手时才需要额外的 Node.js 20+。将 `LXTypeFloret-Adapter.zip` 完整解压，在支持本机 MCP stdio 的客户端手动添加服务，命令填 `node`，第一个参数填解压后 `main.cjs` 的绝对路径。需要中文说明时再依次加上 `--lang` 和 `zh-CN` 两个参数。程序不会自动配置客户端。

从源码根运行 `node adapter/main.cjs`，从适配器解压目录运行 `node main.cjs`。服务启动后静默等待协议输入，可用 `node main.cjs --lang zh-CN --help` 查看中文帮助。默认英文。网页记住手动选择的语言，服务每次以启动参数为准。两边切换语言都不翻译输入或生成的 TypeScript。服务固定返回精确类型，宽泛对照在网页上查看。

客户端一般负责握手。自行测试可逐行发送以下 UTF-8 消息，收到初始化响应后再发第二行。`json` 需要传配置原文字符串，以便检查重复键和数字精度。

```json
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"demo","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/list"}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"generate_types","arguments":{"json":"{\"agents\":[{\"mode\":\"read\"},{\"mode\":\"write\"}]}","path":"$.agents[*].mode"}}}
```

第 3 号响应的文本是

```ts
export type SelectedValue = "read" | "write";
```

省略 `path` 则返回完整声明。`mode` 可选 `tuple`（默认）或 `array`。`name` 仅用于根类型，默认 `Config`。每行消息限 2 MiB。

## 隐私、更新与验证

网页只读取输入和主动选择的文件。浏览器允许时仅记忆明确选择的语言。无效偏好回退英文，存储不可用仍能切换。刷新或关闭前请自行保存配置。网页和服务均不联网、不上报。服务只用标准输入输出。类型会暴露原始取值，助手客户端也可能向外发送内容，请排除密钥及其他隐私。

保留上一版可随时回退，更新时替换独立网页或将整套新适配器解压到单独目录。无需迁移数据。源码包 `LXTypeFloret-Source.zip` 内可用 `node build.cjs` 重建网页，用 `node --test tests/core.cjs tests/adapter.cjs` 复测。详见[实测记录](docs/testing.md)和[权利说明](RIGHTS.md)。
