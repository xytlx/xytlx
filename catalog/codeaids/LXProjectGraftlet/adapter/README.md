# LXProjectGraftlet 0.1.1 · local adapter

Generate temporary TypeScript project configs from an explicit list of changed paths. Node.js 20+ is required. Keep all files together. No install step, packages, network access, project reads or project writes. No compiler or Git process is started.

## Run once

Run `node main.cjs --plan`. Supply one JSON object through standard input and close the input stream. PowerShell example:

```powershell
'{"changes":"M src/main.ts\nD src/old.ts"}' | node main.cjs --plan
```

`node main.cjs --help` shows the options. Add `--lang zh-CN` for Simplified Chinese messages. English is the default. No preference is written. Plan mode sends JSON to stdout and errors to stderr, with exit code 1 on failure.

## Attach a local client

For a stdio server use command `node` and one argument, the absolute path to the extracted `main.cjs`. Use a trusted copy. In clients that accept this format, replace the path placeholder and add only the new entry manually. Use forward slashes on Windows.

```json
{
  "mcpServers": {
    "graftlet": {
      "command": "node",
      "args": ["REPLACE_WITH_ABSOLUTE_PATH_TO_main.cjs"]
    }
  }
}
```

Run `node main.cjs` to test by hand. Send one UTF-8 JSON message per line. Wait for the initialize response and check the version before sending the next two lines.

```jsonl
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"example","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/list"}
```

```json
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"plan_typecheck","arguments":{"changes":"M src/main.ts\nD src/old.ts"}}}
```

Expect `result.structuredContent.count` to be 1. The deleted path is in `skipped`. Each group carries its own `output` destination and `config`. A text copy of the plan and one embedded JSON resource per config are also returned. Resource URIs identify inline data only. Clients vary in their save controls. If needed, copy just the config below to `tsconfig.check.json` in the project root.

```json
{
  "extends": "./tsconfig.json",
  "compilerOptions": { "noEmit": true },
  "files": ["./src/main.ts"],
  "include": []
}
```

## Map directories

Example input to `--plan` or `params.arguments`:

```json
{
  "changes": "src/main.ts\nM app/Home.tsx",
  "projects": [
    {"directory": ".", "base": "tsconfig.json", "output": "tsconfig.check.json"},
    {"directory": "app", "base": "app/tsconfig.app.json", "output": "checks/app.json"}
  ]
}
```

Plain paths or simple status lines only. Use project-relative paths throughout. Supply a single `.` fallback if customizing the mappings. Deepest directory wins. Only .ts, .tsx, .mts and .cts roots, including declarations, are selected. Paths must match case exactly. Do not use parent steps, absolute paths, globs or shell syntax. Limit inputs to 16 mappings, 2,000 lines, 65,536 UTF-16 units in changes, 512 per path, 255 per segment and 256 KiB per message.

Review each output and save it in the stated location without overwriting an existing file. Use a trusted local compiler separately. Imports may also be checked. Project references are not inherited. Composite and incremental projects may need full checks and can write build information despite noEmit. A client or model may handle inputs outside this process. Review its data policy before sharing paths.

## 简体中文

解压后保留所有文件。日常单次使用可运行 `node main.cjs --lang zh-CN --plan`，通过标准输入传入上方 JSON 并结束输入。助手接入请选择本机 stdio，命令为 `node`，参数依次为 `main.cjs` 的绝对路径、`--lang` 和 `zh-CN`。英文为默认语言，参数只影响本次运行的工具说明和提示。协议名、路径和 JSON 键不翻译。

所有路径相对项目根目录。自定义规则应包含一条 `.` 兜底规则，匹配最深目录。每组返回独立的 JSON 资源。若客户端不提供保存按钮，复制对应 `config` 对象，按 `output` 指示的位置保存，不要覆盖原文件。工具不读写项目，不执行输入或运行检查。导入文件也可能被检查。项目引用不继承，复合项目可能需要完整构建，增量编译仍可能留下构建信息。

MIT · Copyright 2026 xytlx. Independent implementation.
