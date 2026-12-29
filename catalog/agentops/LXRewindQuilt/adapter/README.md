# LXRewindQuilt CLI · 0.1.1

Capture selected pre-task bytes, compare later, then copy originals into a new directory for review. Extract this archive into its own directory and run Node.js 20+ there. No dependency installation or agent integration is required.

Assume a project named `demo` with `src/main.ts` and `notes.md` in the current directory. Pause edits while running each command.

```sh
node main.cjs --help
node main.cjs capture --workspace demo --out before.lxq --file src/main.ts --file notes.md
node main.cjs compare --workspace demo --pack before.lxq
node main.cjs recover --workspace demo --pack before.lxq --file src/main.ts --out review
node main.cjs --lang zh-CN --help
```

1. **Capture** before the task. Repeat `--file` with exact workspace-relative paths using forward slashes. Use `--all` instead to capture every eligible file. Unchecked eligible paths are recorded without their contents.
2. **Compare** after the task. The command prints JSON. The workspace leaf name must match. Verify it is the same location. A different directory with the same name cannot be distinguished. Status values are changed, deleted, added, excluded (no original saved) and unchanged. Lengths are bytes. A missing size is null. Filtered paths are not in the list.
3. **Recover** recomputes the comparison, then writes `review/originals/` and `review/manifest.json`. Use `--all` to include every saved original, including unchanged files. A new destination and an existing parent are required. On failure the process exits with status 1. Check partial output if a disk operation failed and retry with another unused name.

Keep both pack and output outside the workspace. Use local absolute paths or paths from the current directory, without parent traversal. Use a stable ordinary directory without links, mounts, other writers or untrusted processes. Junctions, symbolic links, multiply linked files in the scanned tree, device names and conflicting case or Unicode paths can cause rejection. File contents, names and paths are preserved. Permissions, times, empty directories and alternate streams are outside the format.

Limits apply to each scan of protected files. Up to 2,000 eligible entries, 4 MiB per original or compared counterpart and 16 MiB total. Up to 100,000 enumerated items. Common credentials, settings, archives, chat data and build folders are skipped by name. Review secrets yourself. The .lxq file is **unencrypted**. Its SHA-256 checksum detects corruption but cannot establish authorship. No network, Git operation, chat access or automatic changes to the workspace. Use only your own checkpoints.

English is the default. Choose `--lang en` or `--lang zh-CN`. An explicit `LXREWINDQUILT_LANG` environment setting can be reused across invocations. The flag takes precedence. Invalid values fall back to English. The CLI never changes shell settings or writes preferences into a project.

## 简体中文

解压后在此目录用 Node.js 20+ 运行，无需安装依赖。上方命令假设当前目录下有 demo 项目。运行 `node main.cjs --lang zh-CN --help` 查看中文帮助。可用 `LXREWINDQUILT_LANG` 设置终端偏好，单次参数优先。无效值回退英文。

任务前用 capture 留包，任务后用 compare 输出 JSON 清单。recover 会重新核对，把勾选的改前字节和清单写进全新目录。每个相对路径使用一次 `--file`，以 / 分隔。也可用 `--all` 选择全部可用原件，包括未变文件。父目录应已存在，包和输出都放在工作区外，不可跳转上级目录。发生磁盘错误时，请检查部分输出并更换新名称。

只处理有权复制的普通静止目录。不要使用链接、挂载或有并发写入的目录。仅核对目录名，无法验证相同名称的目录身份或改动来源。按名称过滤常见凭据、存档和构建目录，留包前自行检查敏感内容。未勾选的普通文件仅记录相对名。包未加密，无来源认证。最多 2,000 项，受保护文件和对比文件每个 4 MiB，每侧总计 16 MiB。只保留相对路径和字节。不联网，不操作 Git、聊天记录或原工作区。
