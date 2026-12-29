# LXNotebookBeryl CLI 0.1.1

Use Node.js 20+ in this extracted directory. No packages, Python, network or editor integration are required.

```sh
node main.cjs --help
node main.cjs notes.ipynb notes.py --map notes.beryl.json
node main.cjs notes.py rebuilt.ipynb --map notes.beryl.json
node main.cjs notes.py clean.ipynb --map notes.beryl.json --clear-outputs
node main.cjs standalone.py new.ipynb
node main.cjs --lang zh-CN --help
node main.cjs --lang en --help
```

Use new output names. Input and map reads require local read access. Output files require a writable folder. Exit 0 means success, 1 means an error. English is the default. An explicit language choice is remembered in `.beryl-language` beside the program when writable. It still applies for one run on read-only copies. Input code and attachment contents never run.

Going to Python, `--map` creates a private JSON snapshot of the entire notebook. Going back, it reads that file. Keep each `id` on the `# %%` marker. Use `# %% [markdown]` or `# %% [raw]` with commented lines. Titles and extra marker options are discarded. Script text alone omits outputs, counts, metadata and attachments. A trusted matching map restores notebook metadata and unchanged cells. The first change in the ordered code cells clears results there and below. Use `--clear-outputs` on rebuild whenever historical results may be unsafe to reuse.

The converter supports UTF-8, format 4, ordinary Python strings and triple quotes. It does not execute Python or validate full syntax. Maximum 16 MiB per file, 5,000 cells and 200,000 script lines. Outputs use LF. Structural validation does not establish file trust. This independent tool is MIT licensed, copyright 2026 xytlx.

## 简体中文

在解压目录中用 Node.js 20+ 执行上面的示例。无需联网、安装依赖、Python 或编辑器。`--lang zh-CN` 切换到中文，`--lang en` 切回英文。默认英文，明确选择后在程序目录的 `.beryl-language` 记忆，目录只读时本次仍生效。成功退出码为 0，错误为 1。只读输入，不执行代码，不覆盖已有文件。请在可写文件夹中指定新文件名。

笔记本转脚本时，`--map` 新建含完整原笔记本的私有 JSON 映射。反向转换时同一参数读取映射。保留 `# %%` 上的 `id`，Markdown 或原文使用 `# %% [markdown]` 或 `# %% [raw]` 并逐行注释。额外标题和选项会丢弃。脚本本身不含输出、执行计数、元数据和附件。配套映射恢复笔记本元数据及未改单元信息，从首个代码变化处起清空后续结果。重建时可用 `--clear-outputs` 清空全部输出。

仅支持 UTF-8 和第 4 版笔记本，识别普通引号及三引号，无法完整检查语法或证明文件可信。每个文件最多 16 MiB、5,000 个单元、200,000 行脚本，输出使用 LF。请妥善保管映射。
