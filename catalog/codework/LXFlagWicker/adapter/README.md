# LXFlagWicker CLI 0.1.1

Compose local EditorConfig fragments, trace a path, compare two paths or check an expected result. Extract all files together and use Node 20+. No installation or network connection is required. See LICENSE for the MIT terms.

```sh
node main.cjs --help
node main.cjs --lang zh-CN --help
node main.cjs compose base.editorconfig local.editorconfig
node main.cjs query src/index.ts base.editorconfig local.editorconfig
node main.cjs compare src/index.ts docs/guide.md base.editorconfig local.editorconfig
node main.cjs check src/index.ts indent_size=2 end_of_line=lf -- base.editorconfig local.editorconfig
```

For a reproducible example, save this as base.editorconfig.

```ini
root = true

[*]
indent_style = space
indent_size = 4
end_of_line = lf
```

Save this as local.editorconfig in the same directory.

```ini
[*.ts]
indent_size = 2
```

The example check returns [] and status 0. Changing the expected indent to 8 returns a mismatch and status 1. Only the listed keys are checked. Use key=unset to require absence. Compare and check use parsed values, including exact case for custom values. Query also returns inferred widths in format, all matching assignments in history, and scope in root. Compare reports differences in final section properties. A null value means absent.

Compose writes UTF-8 with LF to stdout. Save that stream as .editorconfig with a UTF-8 preserving shell or use the desktop export. Avoid redirecting over any input or existing file. Other commands write JSON. Diagnostics go to stderr. Exit 2 means invalid input. Put --lang en or --lang zh-CN before the command. Language is per invocation, defaults to English and never changes data keys.

Only explicitly listed local regular files ending in .editorconfig are read. No settings are written. No parent scans, imports, packages or path lookups. Use up to 64 files, 512 KiB and 12,000 lines. Paths are case-sensitive relative strings with / separators. Later matching sections win. Last preamble root wins. An unset assignment clears a property. Unknown properties remain intact. Use whole-line comments and positive widths. Patterns support *, **, ?, character sets with literal hyphens, nested alternatives and ascending integer ranges. Large expansions and unsupported syntax are rejected. The preview covers one directory and cannot predict editor defaults.

## 简体中文

解压后保留全部文件，在同一目录使用 Node 20+ 运行 `node main.cjs --lang zh-CN --help`。语言参数只影响本次调用，默认英文。输入为本地 UTF-8 文件，名称须以 .editorconfig 结尾。不会扫描父目录、联网或写入设置。

上方两个示例片段按参数顺序合成，最后匹配的规则优先。compose 向标准输出写配置，其余命令输出 JSON。query 查询来源与推导值，compare 对照两条相对路径，check 只验证列出的键，键=unset 表示应不存在。示例期望缩进为 2，改为 8 将报告差异。退出码 0 表示成功，1 表示差异，2 表示输入错误。错误和提示写入标准错误流。请勿将输出直接重定向到任何输入或已有文件。
