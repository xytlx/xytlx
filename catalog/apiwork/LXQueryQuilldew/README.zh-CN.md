# LXQueryQuilldew 0.1.0 · 接口查询参数示例填充

从 OpenAPI 规范中挑选示例、默认值或自定义值，生成编码后的相对地址，核对每项来源并重用样例。全程不发送接口请求。

[English](README.md) · [MCP 说明](adapter/README.md) · [测试记录](docs/testing.md)

## 快速使用

1. 双击 **LXQueryQuilldew.html**，用新版桌面 Chrome 或 Edge 打开。首次显示英文，点右上角 **简体中文** 即时切换。可直接修改内置示例。
2. 点 **导入 JSON**，选择本机 UTF-8 文件或粘贴下方内容，再点 **应用 JSON**。新规范会替换原工作区。

```json
{"openapi":"3.1.0","info":{"title":"Field Guide","version":"1"},"paths":{"/birds":{"get":{"parameters":[{"name":"region","in":"query","required":true,"schema":{"type":"string"},"examples":{"coast":{"value":"North & West"}}},{"name":"limit","in":"query","schema":{"type":"integer","default":25}}]}}}}
```

3. 左侧选接口，在 region 的取值来源中选 **示例 · coast**，地址应为 `/birds?region=North%20%26%20West`。勾选 limit 才加入 `&limit=25`。字符串输入纯文本，其余类型输入 JSON。必填项必须启用且不能为空。
4. **填入示例** 会启用有候选值的未勾选行，优先保留已编辑的草稿，否则依次选第一个示例或默认值。取消勾选保留草稿，**清空** 重置当前接口。点 **来源记录** 可核对编码片段和指针。
5. **复制地址** 包含原样路径，**复制查询串** 从问号开始。浏览器禁止自动复制时按提示手动复制。**导出样例** 保存方法、路径、选择、来源和结果。重用时先载入同一规范，再导入样例 JSON。命名示例值变化将阻止重用，序列化规则变化时需重新核对预览。

按 Alt+/ 查找操作，回车聚焦，Esc 返回。语言切换保留编辑状态。本机仅记住明确选择的语言，偏好无效时回到英文，无法存储时仍可切换。刷新、重载或更换规范前先导出。仅按操作读取文件、复制或下载，无需账号、扩展或站点权限。样例和剪贴板可能含敏感值，分享前请检查。

## 适用范围

支持包含 paths 的 OpenAPI 3.0 / 3.1 JSON。方法级同名查询参数覆盖路径级声明。解析路径项、参数、模式、命名示例的本地 JSON 指针，忽略引用旁的字段。区分参数示例、模式示例和模式默认值。

| 样式 | 展开 | 值类型 |
| --- | --- | --- |
| form | 默认开启 | 简单值、重复键数组、按属性展开的扁平对象 |
| form | 关闭 | 简单值、逗号分隔的数组或扁平对象 |
| spaceDelimited / pipeDelimited | 关闭 | 数组，分别用 %20 与 %7C 分隔 |
| deepObject | 显式开启 | 扁平对象，方括号编码为 %5B 和 %5D |

采用 UTF-8 百分号编码。拒绝跨参数键冲突及歧义分隔符。保留路径占位符，不拼接服务器。未支持 YAML、外部引用、保留字符直通、content 参数、null、空集合、多层集合和组合模式。只检查基本类型，不做完整模式校验。避免使用高精度数字和重复 JSON 键。输入最多 2,000,000 字节、64 层、100,000 节点、1,000 个操作，每个操作最多 256 个参数，每个参数最多 80 个候选值，每值最多 16,384 个 JSON 字符，查询串最多 128 KiB。展开过大请拆分规范。

## 可选的 MCP 服务

安装环境需已有 Node.js 22 或更新版。完整解压 **LXQueryQuilldew-Adapter.zip**，在支持本地 MCP 的客户端新增 stdio 服务，命令为 `node`，第一个参数为解压目录内 main.cjs 的完整路径。需要中文时再加独立参数 `--lang=zh-CN`。客户端使用 mcpServers 配置时可合并下面条目，替换路径占位符并保留已有条目。

```json
{
  "mcpServers": {
    "lxqueryquilldew": {
      "command": "node",
      "args": ["ABSOLUTE_PATH_TO_UNZIPPED_FOLDER/main.cjs"]
    }
  }
}
```

重连后用 `lxqq_inspect` 传入 spec 对象列出接口和来源，再用 `lxqq_build` 传入 spec、path、全大写 method 和 selections。单次输入错误语言可用 language 指定。详见[完整请求示例](adapter/README.md)。客户端可能另行记录或传输数据。移除该服务条目并删除文件即可卸载，保留旧副本即可回退。

从源码目录执行 `node build.cjs`、`node --test tests/core.cjs` 和 `node --test tests/adapter.cjs`。浏览器测试另需 Playwright。MIT，版权 2026 xytlx。
