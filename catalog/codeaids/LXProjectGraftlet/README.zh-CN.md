# LXProjectGraftlet · 按指定文件生成类型检查配置

**0.1.1**  在离线网页按 **Alt + /**，输入按钮或输入框名称，按回车即可定位。不会自动执行操作。按 Esc 返回。 支持系统的减少动画设置。


只想检查刚改过的几个 TypeScript 文件时，粘贴相对路径即可生成临时配置。它继承现有项目设置，按目录分组，保存前就能核对各组的文件清单。

[English](README.md) · 0.1.1 · [MIT](LICENSE)

## 日常使用

1. 用桌面浏览器双击打开 `LXProjectGraftlet.html`。首屏是标有 Example 的示例。右上角点“简体中文”，再点“新建清单”，粘贴相对项目根目录的路径，每行一条。
2. 核对“基础配置”和“另存为”。默认分别是根目录的 `tsconfig.json` 和 `tsconfig.check.json`。多项目可点“添加目录”。所有字段均从同一个项目根目录算起，最深的匹配目录优先。
3. 逐组点“下载 JSON”或“复制 JSON”。按预览上方的完整相对路径放置文件，必要时先新建目录，保留原定文件名。使用默认位置时，在项目根目录用自己信任的编译器运行 `tsc -p ./tsconfig.check.json`。

浏览器下载只保留文件名，留在下载目录会导致相对路径失效。已有同名文件时请先修改“另存为”，不要覆盖。用完可移除临时配置。离线网页无需安装、登录或授权读取项目。复制若被浏览器拦截，可对选中的 JSON 按 Ctrl+C 或 ⌘C。

### 可粘贴的内容

```text
M src/main.ts
A "src/new view.tsx"
D src/old.ts
packages\ui\Badge.tsx
```

- 支持纯路径及简单的 M、A、D、T、?? 状态前缀。删除优先。重命名或复制可直接填写新路径，或用制表符分隔 R100、C100 和新旧路径，也可用 `R  old.ts -> new.ts`。文件名开头像状态码时给整个路径加引号。请先解决合并冲突，把转义或二进制清单还原成纯文本。
- 选取 .ts、.tsx、.mts、.cts 文件，包括声明文件。其他类型、删除项和重复项可在“已跳过的行”中核对。路径大小写须一致。
- 支持正反斜杠。请避免绝对路径、上级目录、通配符、控制字符、保留设备名和命令行特殊符号。目录和输出位置各自唯一，不能覆盖所列基础配置。
- 最多 16 条规则、2,000 行、65,536 个 UTF-16 代码单元。每个路径最多 512 个，单段最多 255 个。工具不检查文件是否存在、是否为符号链接或实际属于哪个项目，请自行核实。

## 检查范围

生成的 `extends` 与 `files` 从临时配置所在目录算起。`include: []` 覆盖继承的通配范围，`files` 替换原有根文件清单。基础配置其他选项沿用 TypeScript 的解析规则。导入模块和环境类型仍可能一起被检查。只靠原范围引入的全局声明可能缺失，需要时请显式添加。局部检查可能遗漏调用方等其他文件的错误。详见 [TSConfig 参考](https://www.typescriptlang.org/tsconfig/)。

[项目引用](https://www.typescriptlang.org/docs/handbook/project-references.html)不会随配置继承，建议选择实际子项目的基础配置。启用 `composite` 后，导入的实现文件未列入清单可能报 TS6307。工具保留这些约束，不重建引用关系。发布前仍需全量验证。[noEmit](https://www.typescriptlang.org/tsconfig/noEmit.html) 抑制常规编译输出，实际运行编译器时仍可能写入[增量构建信息](https://www.typescriptlang.org/tsconfig/tsBuildInfoFile.html)。请检查继承的编译选项和缓存位置是否冲突。

## 可选的本机助手接入

日常使用只需 HTML。让助手直接取回配置时，需准备 Node.js 20 或更高版本，解压 `LXProjectGraftlet-Adapter.zip`，保留同目录全部文件。解压目录的启动命令为 `node main.cjs`，源码目录用 `node adapter/main.cjs`。可追加 `--plan` 从标准输入读取一个 JSON 对象，单次输出计划后退出。

在客户端手动新增本地 stdio 服务，命令填 `node`，参数单独填解压后 `main.cjs` 的绝对路径。若客户端采用以下格式，请替换路径占位符，只合并新条目，不覆盖原配置。Windows 路径可用正斜杠。

```json
{
  "mcpServers": {
    "graftlet": {
      "command": "node",
      "args": ["REPLACE_WITH_ABSOLUTE_PATH_TO_main.cjs"]
    }
  }
}
```

完成 [MCP 2025-11-25 初始化](https://modelcontextprotocol.io/specification/2025-11-25/basic/lifecycle) 后，发送下方单行请求。

```json
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"plan_typecheck","arguments":{"changes":"M src/main.ts\nD src/old.ts"}}}
```

预期 `result.structuredContent.groups[0].output` 为 `tsconfig.check.json`，删除项出现在 `skipped`。每组同时返回内嵌 JSON 资源。客户端支持时可直接保存，否则复制对应 `config` 对象。以上示例的配置为

```json
{
  "extends": "./tsconfig.json",
  "compilerOptions": { "noEmit": true },
  "files": ["./src/main.ts"],
  "include": []
}
```

完整握手、多目录请求和命令行示例见[适配器说明](adapter/README.md)。服务模式下标准输出仅含协议消息，每条最多 256 KiB 输入。工具不运行命令、读取项目、修改配置或执行类型检查。

## 语言与隐私

首次打开和偏好无效时均显示英文。网页只在存储可用时记住手动选择的语言，刷新后重新显示示例。输入不上传，复制或下载由用户发起。助手服务和单次命令默认英文，可追加 `--lang zh-CN` 或 `--lang en`，仅影响当前进程说明和提示。路径、协议字段、跳过原因代码和配置内容保持不变。接入第三方助手时请另行确认客户端如何处理这些路径。

## 重建和验证

源码根目录运行 `node build.cjs` 重建单文件网页。运行 `node --test tests/core.cjs` 和 `node --test tests/adapter.cjs` 复测。浏览器命令、可选编译器实验和平台限制见[测试记录](docs/testing.md)。已实测 Windows 桌面版 Chrome 和 Edge，未实测 macOS。许可和兼容说明见 [RIGHTS.md](RIGHTS.md)。
