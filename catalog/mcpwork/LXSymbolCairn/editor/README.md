# LXSymbolCairn 0.1.1

Export symbol positions for offline navigation. In a trusted local folder, run **LXSymbolCairn: Export Symbol Snapshot** and select saved source files with an existing document symbol provider. Wait for language support if needed. Check the preview before choosing **Save snapshot as…** and a new local JSON filename. Esc cancels. Use **LXSymbolCairn: English / 简体中文** to change language.

Review every identifier and relative path. Select files in one folder, up to 100 files and 8 MiB per file. Complex provider labels, unsaved changes, unavailable symbols and invalid ranges can prevent export. Only simple identifiers and dotted names are supported. No source text, provider details, file URIs or absolute paths are included. The editor's enabled providers can process selected documents under their own permissions. Re-export after edits. This independent extension does not install or start language servers itself.

## 简体中文

在可信本地工作区运行 **LXSymbolCairn: Export Symbol Snapshot**，选择同一工作区文件夹中已保存的源文件。语言支持就绪后检查预览，选“快照另存为…”并使用新的本地 JSON 文件名。Esc 取消。命令 **LXSymbolCairn: English / 简体中文** 可切换语言。

请逐项核对标识符与相对路径。最多选 100 个文件，单个不超过 8 MiB。仅支持简单标识符和点分名称。复杂标签、未保存修改、无符号或无效范围均可能阻止导出。快照不附正文、详情、文件 URI 或绝对路径。编辑器启用的提供程序依自身权限处理文件。本扩展不自行安装或启动语言服务器。编辑后请重新导出。
