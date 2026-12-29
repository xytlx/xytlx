# LXInvokeDaphne 0.1.0 · 技能调用方式核对

核实一份声明为“仅手动”的技能在迁移后是否仍允许模型调用。按宿主对照结果、追溯原文行号，导出完整矩阵和人工迁移清单。

[English](README.md) · [MCP 服务说明](adapter/README.md) · [测试记录](docs/testing.md)

## 直接使用

双击 **LXInvokeDaphne.html**，用允许 JavaScript 的现代桌面浏览器打开。无需安装、联网或启动服务器。右上角可从 English 切换为简体中文。只在本机记住明确选择的语言，存储不可用时本次仍可切换，下次默认英文。

1. 先点示例首行的 Atlas 和 Orbit。前者执行模型调用限制，后者仍允许两种调用。Nimbus 的支持情况未知。三个宿主均为虚构示例。
2. 打开“宿主设置”，输入已核实的能力或打开 JSON 文件。缺少依据时选“未知”。点击“应用设置”。“保存宿主 JSON”可保留表格供下次使用。
3. 点击“打开 SKILL.md”选择文件，也可以粘贴。首次输入替换示例文档，之后的输入追加。相同文件名用编号区分。编辑只作用于内存中的副本，导入失败会保留先前的文档。
4. 点选单元格查看前置字段和行号。右侧分别列出模型能否看到描述、用户能否手动调用、模型能否自主调用。展开“判定依据”查看宿主设置。“限制落空”和“待复核”可包含同一项技能。
5. 点击“矩阵 JSON”和“迁移清单”。两种下载都包含所有文档与宿主，不受当前筛选影响。前者含能力表、声明、行号与结论，后者是 UTF-8 纯文本待办。

按 Alt+/ 搜索操作，回车定位，Esc 返回。可用 Tab 和回车选择单元格。重载前请导出需要的结果。清空或刷新不会改动源文件。

## 复现一次限制落空

粘贴以下内容。

~~~yaml
---
name: publish-notes
description: Publish a summary.
user-invocable: true
disable-model-invocation: true
---
~~~

在“宿主设置”中选择“编辑 JSON”，粘贴下面的数组并应用。

~~~json
[
  {"name":"A","visible":true,"manual":true,"model":true,"honorManual":true,"honorModel":true,"hideWhenDisabled":true},
  {"name":"B","visible":true,"manual":true,"model":true,"honorManual":true,"honorModel":false,"hideWhenDisabled":false}
]
~~~

A 隐藏描述，仅允许手动调用。B 仍开放两个入口，提示第 5 行的限制落空。结果取决于输入的策略，迁移前需要在实际宿主上复核。

| 宿主字段 | 为 true 时的含义 |
| --- | --- |
| `visible` | 默认将技能描述放进模型可见目录 |
| `manual` | 默认允许用户手动调用 |
| `model` | 默认允许模型自主调用 |
| `honorManual` | 执行 `user-invocable: false` 指定的手动限制 |
| `honorModel` | 执行 `disable-model-invocation: true` 指定的模型限制 |
| `hideWhenDisabled` | 上述模型限制生效时也隐藏描述 |

省略能力或使用 `null` 表示未知。限制只能收紧权限，已关闭的入口不会被声明重新打开。未知值会影响结果时才保留未知。若明确要求关闭但推导为允许，标记为限制落空。可见性不能单独证明调用权限。

## 适用范围

- 每批 1–40 份 UTF-8 文件，每份最大 128 KiB，合计最大 512 KiB。每张表 1–8 个宿主，名称各不相同，每个不超过 48 个 UTF-16 单元。宿主 JSON 最大 32 KiB，重复键或错误值需要先修正。
- 只核对文件开头的 `---` 围栏，结束行不超过第 257 行。使用简单顶层键，填写非空的 `name`（不超过 96 个单元）、`description` 和不带引号的小写布尔值。描述也可用缩进的 `|` 或 `>` 文本块。缺少可选开关时沿用默认值并提示复核。重复或错误的开关在影响判定时保留未知。身份字段无效或结构无法判定时整行未知。每份最多列出 32 个问题及截断提示。
- 仅支持有限的前置字段语法，不覆盖完整 YAML、复杂嵌套、转义、别名、额外策略文件、客户端发现或运行时覆盖规则。不执行技能，不扫描环境，不更改客户端。
- 文档只在当前页面内存中使用。导出含文件标识、技能名、宿主名和诊断涉及的字段名，省略描述和正文。分享前请检查报告。浏览器可能保留下载记录。移除程序时删除自己的副本及手动添加的客户端配置。
- 可选 MCP 标准输入输出服务需要 Node.js 22 及以上版本。解压 Adapter 包，按其中的 README 将 `node` 设为启动命令，将解压后的 `main.cjs` 绝对路径设为唯一参数。调用 `lxinvokedaphne_audit`，提供文档文本与能力表，使用 `"lang":"zh-CN"` 获取中文建议。客户端自己的联网和记录设置须另行核实。

## 构建与测试

在源码目录运行 `node build.cjs` 重建独立网页。运行 `node --test tests/core.cjs tests/adapter.cjs` 核对核心和服务。浏览器自动测试需要本机已有 Playwright 和桌面浏览器。详见[测试记录](docs/testing.md)。采用 [MIT 许可](LICENSE)。
