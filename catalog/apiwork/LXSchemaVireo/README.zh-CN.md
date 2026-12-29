# LXSchemaVireo 查询字段随文释义

对照本地 GraphQL 类型定义查阅查询中的字段，逐路径查看真实名称、返回类型、说明、参数、默认值及弃用原因。可导出 Markdown 或 JSON。

[English](README.md) · [MCP 配置与调用](adapter/README.md) · [测试记录](docs/testing.md)

## 打开与使用

1. 在桌面浏览器双击打开 **LXSchemaVireo.html**，无需安装 Node、扩展或服务器。默认英文，右上角选择“简体中文”。点击示例中的 planets，比较传入值和默认值。“需要检查”会列出示例中的弃用字段和缺失字段。
2. 点击“编辑输入”，左侧粘贴 SDL 或内省 JSON，右侧粘贴查询。也可分别打开 UTF-8 文件，确认替换草稿后点击“定位字段”。遇到语法错误可按提示修改后重试。取消会放弃草稿并保留原结果。
3. 点击查询字段或下方路径，上方显示类型路径和解释。点击行号可回到查询。复制按钮可复制当前原文或响应路径。“导出文档”包含所有路径，筛选不会删减导出内容。

按 Alt+/ 查找操作，方向键选择，Enter 聚焦，Esc 返回。只记住显式选择的语言，无法使用存储时本次仍可切换。刷新或关闭前请自行保存输入。

## 试用一组输入

左侧填写以下类型定义。

```graphql
type Query { station(id: ID!): Station }
type Station {
  "站点名称" name: String!
  code: ID @deprecated(reason: "请改用 id")
  id: ID!
}
```

右侧填写查询。

```graphql
query Reading { site: station(id: "N7") { name code altitude } }
```

site.name 对应 Station.name，code 已弃用，altitude 不在定义中。父字段缺失时，子路径会显示无法定位。

## MCP 服务

解压 **LXSchemaVireo-Adapter.zip**，准备 Node.js 22 或更高版本。在支持 stdio 的 MCP 客户端中将命令设为 node，参数为解压后 main.cjs 的绝对路径，其他文件保留在原处。调用 lxschema_vireo_trace，传入 schema 和 query 两个字符串。language 可设为 zh-CN，format 可设为 markdown。详见[配置示例](adapter/README.md)。

## 边界与隐私

- 工具不联网、不请求接口、不运行查询。只读主动选择的文件，点击复制或导出时写入剪贴板或下载。仅处理有权使用的资料。MCP 客户端另有自己的数据处理方式，分享前请检查说明和参数值。
- 支持 SDL、带 data.__schema 或 __schema 的内省 JSON，或含 types 的内层对象。请保留字段说明、参数、弃用项与完整 ofType 链。服务端省略的元数据无法还原。
- 静态解析常见查询、变更、订阅、嵌套列表、别名、命名和内联片段。按每个出现位置记录，重复片段可在列表中逐条选择。保留变量原文，不求值指令，不验证片段适用性、参数转换或完整语义，不合并联邦模式。
- 类型定义和查询分别最多 2,097,152 和 131,072 个 UTF-16 单元。每份文档最多 240,000 个词法单元，名称最长 512 字符，嵌套 64 层，遍历 8,000 次选择，展开 2,000 个字段，记录序列化后累计最多 3,000,000 字符。超限请分批处理。

源码目录中执行 `node build.cjs` 构建单文件。用 `node --test tests/core.cjs tests/adapter.cjs` 运行内建测试。浏览器命令见[测试记录](docs/testing.md)。

0.1.0 · [MIT 许可](LICENSE) · [权利说明](RIGHTS.md)
