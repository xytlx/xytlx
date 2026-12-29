# LXBatchPinnace CLI 0.1.1

Build and check text batches offline with Node.js 20 or newer. Extract the whole archive. In that folder, try the following commands in a terminal. All example files are synthetic. No account, installation or key is needed.

```sh
node main.cjs --help
node main.cjs preview examples/notes.csv --model gpt-4.1-mini --text prompt --id id
node main.cjs build examples/notes.csv --model gpt-4.1-mini --text prompt --id id --limit 2 --bytes 50000 --out pack
node main.cjs match pack/map.json examples/output.jsonl examples/errors.jsonl --out report --retry S-02
```

Expect two request files. In the report, S-01 and S-04 succeed, S-02 fails and S-03 is missing. Only S-02 is in retry-001.jsonl. Use a **new output folder** for each run. Existing directories will be refused. Disk errors can leave a partial folder.

- Supply a UTF-8 .csv with unique headers, or .jsonl with one object per line. Use a top-level text field. Omit --id to generate row IDs. Prefer unique strings of up to 128 UTF-16 units without whitespace or controls. Avoid unsafe numbers. Use --endpoint chat (default) or --endpoint responses. Request caps default to 50000 lines and 200000000 bytes including LF.
- Preview writes request JSONL to stdout and counts to stderr. Build writes requests-NNN.jsonl and map.json. Match takes one or more output/error files, in any order. Keep a batch and its map together. Input rows and outputs can be sensitive. Do not upload maps or reports.
- Match writes joined.jsonl, joined.csv and issues.json. CSV includes a protective apostrophe on formula-like cells. Use JSONL for original values. Review before spreadsheet import. Include every output and error file for that map. Unknown and duplicate counts refer to distinct IDs. Malformed lines are reported, even on exit 0. Nonzero exit signals a command, source or file error.
- Repeat --retry ID for each uniquely failed row, or use --retry=--ID for IDs beginning with two hyphens. Review the cause first. This writes retry-NNN.jsonl and retry-map.json. No request is sent. Memory use grows with input size. Token limits and model availability are not checked.
- English is the initial language. Set --lang zh-CN or --lang en. An explicit choice is saved beside main.cjs in .lx-language when writable. Machine fields stay stable. MIT, 2026 xytlx. Independent file compatibility tool.

## 简体中文

完整解压，在此目录打开终端，使用 Node.js 20 或更高版本执行上面四条命令。无需安装依赖、联网或提供密钥。执行 `node main.cjs --lang zh-CN --help` 可切换中文，使用 `--lang en` 切回英文。能写入时会在程序旁的 .lx-language 记住明确选择。缺省或无效时使用英文。

- 样例生成两份请求文件。S-01、S-04 成功，S-02 失败，S-03 缺失。只有 S-02 进入重试。每次换用全新输出目录，磁盘写入出错时目录内可能仅有部分文件。
- 只读 UTF-8 CSV 或 JSONL。使用唯一表头和顶层文本字段，省略 --id 可按行编号。编号上限为 128 个 UTF-16 代码单元，不能含空白或控制字符。长数字请写成字符串。端点选择 --endpoint chat 或 --endpoint responses。默认每个文件至多 50000 行、200000000 字节，计入换行。
- preview 向标准输出写入请求，统计写入标准错误。build 生成 requests-NNN.jsonl 和 map.json。映射含原始数据，请妥善保存。match 同时读取所有成功和错误文件，输出 joined.jsonl、joined.csv 和 issues.json。疑似公式的 CSV 单元格会加英文单引号，原值见 JSONL。导入表格软件前请检查。重复、未知按不同编号计数，退出码 0 也可能有坏行，请查看报告。执行错误返回非零退出码。
- 每个明确失败且唯一配对的编号写一次 --retry ID。以双连字符开头的编号可用 --retry=--ID。核查原因后再处理 retry-NNN.jsonl 和 retry-map.json。工具只生成文件，不发请求。内存占用随数据量增长，不验证模型和令牌限额。
