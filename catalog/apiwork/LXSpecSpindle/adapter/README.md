# LXSpecSpindle CLI 0.1.0

Extract the entire archive to a new folder. With Node.js 20+ installed, open a terminal in that folder. No package installation or network access is needed.

```sh
node main.cjs --help
node main.cjs --demo --report
node main.cjs --spec api.json --out first.json
node main.cjs --spec updated.json --base edited.json --report
node main.cjs --spec updated.json --base edited.json --plan plan.json --out next.json
node main.cjs --lang zh-CN --help
node main.cjs --lang en --help
```

Use synthetic UTF-8 JSON only. Preview is JSON on stdout, errors go to stderr with exit code 1. Output paths must be new. A report lists normalized inputs, matches, manual edits and proposed results. Only --lang persists a preference in .spindle-language next to main.cjs. English is the default. A read-only directory still permits a one-run selection.

The optional base is your previously exported collection. Edit URL variables, structured query values and raw JSON bodies. Keep request descriptions for identity and baseline detection. Unique operationId and exact method/path are checked together. Conflicts block collection output until corrected or explicitly skipped with --hold-conflicts. Old requests affected by conflicts stay in the result.

Use --strategy smart, local or spec, or supply a browser plan with --plan instead. This example prefers incoming values for one matched request and removes a second request only if it is absent upstream.

```json
{"strategy":"smart","choices":{"POST /missions/{id}/scans":"spec","DELETE /signals/archive":"drop"},"hold":false}
```

Plans use method plus original OpenAPI path. Replay only with the same pair of files. Plans are independent of file contents and do not check a fingerprint. Smart preserves edited parameters and the entire edited body. Local prefers prior examples. Spec uses incoming ones. Removed requests stay by default. Explicit choices for those requests are keep or drop.

Scope covers OpenAPI 3.0.x and 3.1.x paths, local non-circular references, path and query examples and one JSON body. Output is a flat Postman v2.1 collection at example.invalid. No real hosts, authentication, custom headers, scripts or saved responses are copied. Masking is limited. Never use secrets. Limit 8 MiB per input and collection, 1,000 operations per side and in output. Complexity limits apply.

## 简体中文

完整解压后，在该目录使用 Node.js 20 或以上版本运行以上命令。无需安装依赖。用 `node main.cjs --lang zh-CN --help` 切换并查看中文帮助。只记录显式语言选择，目录不可写时本次仍有效。

首次输入合成 OpenAPI 3.0.x 或 3.1.x JSON，使用 `--out` 另存集合。可在副本中编辑路径变量、查询值与 JSON 请求体，请保留请求描述。复导时用 `--base` 指定编辑过的集合，先用 `--report` 看差异，再用 `--plan` 重放同组文件的网页方案。方案没有输入指纹，请自行核对输入。只允许写入新文件。

用 `--strategy smart` 保留已编辑的参数与完整请求体，`local` 优先旧值，`spec` 优先规范。移出项默认保留，方案中的 `drop` 只允许移除旧集合独有的请求。冲突会阻止输出，可修正输入或以 `--hold-conflicts` 跳过冲突并保留原请求。只读本地无循环引用、路径和查询样例及一份 JSON 请求体。每份输入和输出集合上限 8 MiB、1,000 个操作，另有限制复杂度。不携带认证、原主机、自定义头、脚本或响应。脱敏能力有限，请只用合成资料。
