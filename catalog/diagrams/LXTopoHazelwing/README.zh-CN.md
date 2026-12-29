# LXTopoHazelwing 设备连接图绘制器

用手工录入的设备、端口和连线生成分区图，检查端口复用和未知端点，导出静态 SVG 和可继续编辑的 JSON。

[English](README.md) · 0.1.0 · [MIT 许可](LICENSE)

## 第一次使用

1. 双击 **LXTopoHazelwing.html**，用桌面版 Chrome 或 Edge 打开。无需安装、账号或服务器。首屏为英文虚构示例，点顶部 **简体中文** 切换语言。
2. 点 **新建** 并确认。点 **添加设备**，填写标识 `S1`、分区 `Rack`、端口 `P1, P2`，保存。再添加标识 `V1`、分区 `Lab`、端口 `eth0` 的设备。
3. 选 **连线 → 添加连线**，起点填 `S1` 和 `P1`，终点填 `V1` 和 `eth0`。填写标签并保存，图中会出现跨区连线。点击图中设备或连线即可编辑。
4. 点击右下角的接线核对结果，选中相关连线修正。端点缺失的连线会留在清单与 JSON 中，图和 SVG 暂时跳过。复用同一端口会提示，即使另一端尚未填对。两端都有记录的复用连线仍会绘制。
5. **关闭或刷新前务必选“导出 → 可编辑 JSON”**。下次用“打开 JSON”并确认恢复。选“导出 → SVG 图形”可另存静态矢量图。请到浏览器下载记录查看文件。

点图标题可改名。分区按首次出现顺序分列，同区可在编辑设备时上移或下移。改设备标识会同步更新连线，删除设备或端口会保留原连线供修正。工具栏可撤销或重做，快捷键为 Ctrl/Cmd+Z 和 Ctrl/Cmd+Shift+Z。当前页面最多保留 40 步。按 Alt+/ 查找操作，Enter 聚焦，Esc 返回。Tab 和 Enter 可操作图中元素。

## 数据与限制

把下列内容存成 UTF-8 JSON 文件，即可导入。

```json
{
  "title": "Bench A",
  "devices": [
    {"id":"S1","zone":"Rack","kind":"switch","ports":["P1","P2"]},
    {"id":"V1","zone":"Lab","kind":"vm","ports":["eth0"]}
  ],
  "links": [
    {"from":{"device":"S1","port":"P1"},"to":{"device":"V1","port":"eth0"},"label":"Bench data","style":"data"}
  ]
}
```

- 必填数组 `devices` 最多 48 台设备，`links` 最多 96 条连线。标题可省略，最长 64 个字符。设备标识、分区、端口名各限 32 个字符。标识唯一，端口在本设备内唯一，每台最多 16 个，匹配区分大小写。表单端口可用逗号或换行分隔，名称含分隔符或首尾空格时请使用 JSON 字符串数组。
- 可选设备名称 `name` 和连线标签 `label` 最长 48 个字符。可选类型 `kind` 支持 device、router、switch、server、vm、storage、desktop、wireless，可选线型 `style` 支持 data、backup、control。类型与线型仅用于显示。连线无方向，两端均须填写设备和端口。
- 字符串为单行，文件上限 512 KiB。未知字段或结构错误会被拒绝。图中长文本会缩略，悬停或打开清单可查看详情。采用自动分区布局，密集图可能有交叉。
- 仅在本机存储可用时记住明确选择的语言，偏好无效时回退英文。工作内容仅保留在当前页面内存中。只读取主动选择的文件，通过浏览器下载导出，无网络请求、设备探测、关系推断或真实连接检测。分享前请核对文件及 SVG 中的名称和说明。

## 可选服务和复测

**LXTopoHazelwing-Adapter.zip** 需 Node.js 22 或更高版本及支持 stdio 的 MCP 客户端。解压后按[服务说明](adapter/README.md)配置。调用 `hazelwing_draw` 可直接取得 SVG、结构数据和提示。提供清单前先核对客户端的数据处理方式。

开发者可解压 **LXTopoHazelwing-Source.zip**，在其顶层目录运行 `node build.cjs` 和 `node --test tests/core.cjs tests/adapter.cjs`。另见[桌面复测](docs/testing.md)与[权利说明](RIGHTS.md)。
