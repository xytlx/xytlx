# LXSkillParterre · 分角色启用技能

**0.1.1**  在离线网页按 **Alt + /**，输入按钮或输入框名称，按回车即可定位。不会自动执行操作。按 Esc 返回。 支持系统的减少动画设置。


给每个助手单独勾选技能，对照不同角色能看到什么，再逐个导出独立的 JSON 目录。可选的本机 MCP 服务一次只提供一个指定角色的说明和正文。

[English](README.md) · 0.1.1 · [MIT 许可](LICENSE)

## 日常使用

双击 **LXSkillParterre.html**，用启用 JavaScript 的桌面版 Chrome 或 Edge 打开。网页可独立离线使用，无需安装、登录或启动服务。首次可勾选或取消勾选示例技能，点“对照角色”查看差异。

1. 点击“导入技能”，选择一份或多份 UTF-8 Markdown 文件。不同文件夹的同名 SKILL.md 可分次添加。首次导入会替换示例，之后的导入会追加到技能库，新增技能默认不勾选。
2. 点击目录预览中的铅笔修改角色名，或点“新建角色”创建一个未勾选技能的角色。切换角色后勾选需要的技能。点击名称可查看原文。同名技能用编号区分，批量操作只影响筛选后的项目。
3. 为每个角色分别点击“导出角色 JSON”。文件存入浏览器指定的下载位置，例如 `role-评审.json`。即便使用搜索，导出仍包含该角色的全部已选技能。没有勾选时导出空目录。

点导入按钮旁的箭头，可打开一份角色 JSON 或清空工作台。重新打开只恢复该角色及其已导出技能。未选技能、其他角色和未导出选择只留在当前页面，请保留原件并在关闭前分别导出。从工作台移除技能不会删除原文件。

首次打开或偏好无效时显示英文。点击“简体中文”立即切换。仅在浏览器允许时在本机记住明确选择的语言。切换会更新界面和内置示例，用户的角色名、原文、编号和 JSON 字段名保持不变。隐私模式或移动网页文件可能使偏好失效。

## 让助手读取目录

只有需要接入助手时才用 **LXSkillParterre-Adapter.zip**。解压后使用 Node.js 20 或更高版本，无需安装其他包。在解压目录中运行 `node main.cjs --catalog sample.json --role Reviewer` 即可试用内置示例。在源码根目录运行 `node adapter/main.cjs --catalog adapter/sample.json --role Reviewer`。启动后会安静等待逐行输入，可用 `--help` 查看说明。

在支持 MCP stdio 的客户端手动新增服务。将示例里的两处路径换成实际绝对路径。Windows 的 JSON 路径可使用正斜杠，反斜杠需要转义。不同客户端的外层设置格式可能不同。

```json
{
  "command": "node",
  "args": ["/path/main.cjs", "--catalog", "/path/sample.json", "--role", "Reviewer"]
}
```

换成自己的文件时，`--role` 必须与文件中的角色名完全一致，区分大小写。网页“接入 MCP”会显示当前角色对应的参数。服务默认英文，在参数末尾添加 `--lang zh-CN` 可切换工具说明和提示，技能原文不会翻译。服务只在启动时读取一次文件。更新目录后需重启，并且只把目标服务接入对应助手。

### 复核适配器示例

每行输入一个 UTF-8 JSON 对象。收到第一行握手回复后再发送初始化完成通知。

```jsonl
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"demo","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/list"}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"list_skills","arguments":{}}}
{"jsonrpc":"2.0","id":4,"method":"tools/call","params":{"name":"read_skill","arguments":{"id":"s1"}}}
```

通知没有回复。第 3 号请求的 `result.content[0].text` 是 JSON 字符串，只有一个技能，编号为 `s1`，名称为 **Evidence review**，说明为 **Check claims against supplied notes.**。第 4 号请求还返回正文 **Pair each claim with a supporting note. Mark gaps explicitly.**。未知编号会被拒绝，也支持 `ping`。

## 权限与限制

- 网页仅读取手动选择的文件。适配器要求一份普通本地 UTF-8 JSON 文件及匹配的角色。请使用本机磁盘，避免符号链接、目录联接与网络共享。工具参数不能换文件或换角色。服务不修改客户端配置，不写入用户文件。
- JSON 为明文。分享前请核对敏感内容和使用权。技能内容只供阅读，工具不会执行脚本或解析外部链接。客户端可能把返回内容交给模型服务商。本工具不限制其他客户端技能、工具或进程，不提供安全沙箱。
- 最多 32 个角色，100 份 Markdown，每份最多 256 KiB，技能文本合计不超过 4 MiB，JSON 不超过 8 MiB，协议请求每行不超过 64 KiB。角色名最长 48 个 UTF-16 单元，以汉字、字母或数字开头，可含空格、点、下划线和短横线。
- 可选的文件头使用两行 `---` 包围。解析顶层 `name` 和 `description` 的简单引号、折叠或多行文本，忽略其他元数据。缺少名称时取一级标题或文件名，说明可空，正文不可空。不支持完整 YAML、关联文件、迁移、同步或完整性检查。
- 首版使用格式 1。更新时请保留旧网页、适配器和原始文件。停用时结束服务并手动移除客户端中的对应配置。

## 源码与复测

解压 **LXSkillParterre-Source.zip**，在源码根目录运行 `node build.cjs` 即可用内置模块重建网页。运行 `node --test tests/core.cjs tests/adapter.cjs` 验证目录核心与真实进程。另见[桌面测试记录](docs/testing.md)和[权利说明](RIGHTS.md)。
