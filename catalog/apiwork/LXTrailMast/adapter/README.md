# LXTrailMast CLI 0.1.0

Keep this folder together. Use Node.js 20+ with built-in Web Crypto. No package installation. Run from the extracted adapter folder with a **synthetic, secret-free** JSON export. Inspect headers, scripts, bodies, URLs and variables. Keep private exports and environments in your own ignore rules. Detection of common credentials can miss secrets. Nothing is redacted.

```sh
node main.cjs --help
node main.cjs split collection.json parts
node main.cjs check parts
node main.cjs rebuild parts restored.json
```

Use a **new** output directory or file in an existing local parent. Keep the rebuilt file outside the parts folder. Use a single collection with name, requests and optional nested folders, or a nonempty array. Each request needs a name and string endpoint. UTF-8 JSON up to 10 MiB, 5,000 requests, 5,000 collections, 96 levels and 300,000 values. Try a minimal sample saved as collection.json.

```json
{"name":"Field","folders":[],"requests":[{"name":"Trail","method":"GET","endpoint":"https://demo.invalid/trails"}]}
```

The index stores original source segments, paths and SHA-256 checksums. Keep it intact. A change inside a request is reported as drift. After reviewing the listed files use `node main.cjs rebuild parts revised.json --accept-changes`. For a new baseline, split that output to a fresh directory. Duplicate IDs are reported and remain in order. Unchanged exports round-trip byte for byte. Exit 0 means success, 1 means refusal or error, 2 means unaccepted changes. A write failure can leave partial new output. Retry with a fresh name.

Use dedicated local directories with no concurrent writers, links, extra files, parent traversal or network shares. The CLI checks links and regular files, but cannot prevent races or recognize every filesystem alias. It never sends requests, runs collection scripts, uploads or changes Git. Scripts and metadata remain in the files. Only `--lang en` or `--lang zh-CN` saves a preference in .trail-language next to the script. English is the fallback.

## 简体中文

完整解压，用 Node.js 20+ 在此目录运行 `node main.cjs --lang zh-CN --help`。首次英文，可用 `--lang en` 切回。仅主动切换才在程序旁写入 .trail-language。无法存储时当次生效。

把上方无密示例保存为 collection.json。仅处理无秘密的合成集合。先人工检查地址、请求头、正文和脚本，在忽略规则中排除私有导出和环境文件。检测可能漏报，不自动脱敏。输入为单个集合或非空数组，支持嵌套 folders，每条请求需有名称与字符串地址。限 UTF-8、10 MiB、5,000 条请求、5,000 个集合、96 层和 30 万个值。

按上面的命令依次分解、核对、重组。使用已有父目录下的全新目录和新文件，重组结果放到分件目录外。保留原索引和文件名。重复标识会提示，保留原序。退出码 0 表示成功，1 表示拒绝或失败，2 表示分件有变化。人工检查变动后才使用 `--accept-changes` 重组，再拆到新目录可更新基准。写入失败可能留下不完整的新输出，请换新名称重试。

只用本机专用目录，避免链接、无关文件、上级跳转、网络共享和并发写入。检查无法防止并发竞态或识别所有文件系统别名。不执行集合脚本、不请求接口、不上传、不操作 Git。脚本与元数据保留在文件里。
