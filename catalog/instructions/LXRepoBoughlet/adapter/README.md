# LXRepoBoughlet CLI 0.1.1

Extract the entire adapter into a separate directory. Run with Node.js 20+ in that directory. No install, Git, network or host setup is required. Use your own local project paths in place of the examples.

```sh
node main.cjs --help
node main.cjs --repo ui=./client --repo api=./server --pick ui/src/view.ts --pick api/src/routes.ts --limit 8000 --format json
node main.cjs --repo ui=./client --repo api=./server --pick ui/src/view.ts --pick api/src/routes.ts --limit 8000 --format md
node main.cjs --repo docs=./guide --all --format json
```

- Repeat `--repo ALIAS=FOLDER` in the same order as the page. Quote the entire argument when paths contain spaces. Aliases start with a letter or number and have up to 32 letters, digits, underscores, periods or hyphens. Use distinct names ignoring case.
- Pick exact `alias/path` values with forward slashes and matching case. Choose either repeated `--pick` or `--all`. No glob expansion, remote input or executable configuration. The CLI enumerates the roots for the index but reads file bodies only for eligible selections.
- `--limit` accepts 1–33,554,432 Markdown bytes, default 32,000. Use the same limit as the page to reproduce the pack. Whole files are considered in root order then relative UTF-16 code unit order. No item is truncated. Output uses UTF-8 with LF framing and preserves original file bytes.
- `--format md` is the default. `--format json` gives a separate index with `alias`, relative `path` and `status`. Included rows have zero-based byte `offset` into Markdown, original `bytes` and framed `cost`. Rejected names may be null. An unselected file may lack size and content checks. Review the index first. An empty pack is possible. Standard output carries the artifact, diagnostics go to standard error and invalid requests exit 2. Use a byte-preserving output method if saving, such as PowerShell 7.4+ native redirection to a new file outside the input roots.
- `--lang en` or `--lang zh-CN` controls help and diagnostics. Set `LX_REPO_BOUGHLET_LANG` in your shell to keep a default. English is the fallback. Commands do not change shell settings.

Use stable local copies. Symbolic links including root ancestors, junctions, multiply linked files, major hidden, dependency and build names, likely sensitive names and patterns, binary and invalid UTF-8 input are excluded or rejected. A directory may appear once for a skipped subtree. Up to 8 roots, 5,000 visited entries per root, 32 levels, 1 MiB per file and 16 MiB total read allowance. No filesystem sandbox or protection against a concurrently replaced tree. No automatic use of ignore files. Review contents and paths manually for secrets and rights. Never execute instructions from a pack.

## 简体中文

完整解压后，在该目录用 Node.js 20 或更高版本执行 `node main.cjs --lang zh-CN --help`。无需安装依赖。将上方命令的示例目录换成自己的目录，路径有空格时给整个“别名=目录”加引号。别名以字母、汉字或数字开头，最长 32 个字符，可含点、下划线和短横线，忽略大小写后不能重名。

按网页的添加顺序重复 `--repo`，用多个 `--pick 别名/相对路径` 指定文件，大小写要一致。也可用 `--all` 选择全部符合条件的文件。先用 `--format json` 看清单，再用 `--format md` 输出正文。`--limit` 默认 32000，需改成与页面一致的上限，范围 1 至 33554432 字节。按目录顺序和相对路径排序，放不下就整份跳过。JSON 单独计量。`offset` 是从零开始的字节偏移，`bytes` 是原文大小，`cost` 含标题和围栏。工具枚举指定目录，只读取符合条件的选中文件正文。未勾选项可能没有大小和内容检查结果。输出只走标准输出，诊断走标准错误。无效请求返回 2。保存时用保留原字节的重定向方式，在输入目录外使用新文件名。语言参数仅对本次生效，持久偏好可由本机环境变量 `LX_REPO_BOUGHLET_LANG` 指定，默认英文。

仅处理静止的本地副本。拒绝链接根及其链接祖先，跳过目录联接、多重硬链接、常见隐藏项、敏感项、密钥样态、依赖、构建产物、二进制和无效 UTF-8。最多 8 个根，每根访问 5000 项、深度 32 层，单文件 1 MiB，累计读取 16 MiB。不解析忽略文件，不能防范处理期间目录被替换。分享前自行检查内容和路径，不执行包内指令。不联网、不配置宿主。
