# LXProjectGraftlet

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Create a temporary TypeScript project file for selected sources while keeping the original compiler settings. Paste changed paths, review the exact roots for each directory, then save the generated JSON where you want to run the check.

[简体中文](README.zh-CN.md) · 0.1.1 · [MIT](LICENSE)

![English workspace with a synthetic two-project example](docs/preview.png)

## Start offline

1. Double-click `LXProjectGraftlet.html` in a recent desktop browser. The first view is a labeled example. Choose **New list** and paste paths from the project root, one per line.
2. Verify **Base config** and **Save as**. The defaults assume `tsconfig.json` and `tsconfig.check.json` at the root. For another project, choose **Add directory**. All fields are relative to the same root. The deepest matching directory wins.
3. Select an output and choose **Download JSON** or **Copy JSON**. Place the file at the displayed path, creating its folder if needed. Preserve its exact filename. Never overwrite an existing config. Repeat for each output. For the default path run `tsc -p ./tsconfig.check.json` from the root with your own trusted compiler.

The browser saves a filename only. Leaving it in Downloads breaks relative paths. Use a different output name if the file already exists. Remove the temporary JSON when finished. No installation, sign-in, project access or network permission is required. Copying may need clipboard permission. When blocked, use the selected text and Ctrl+C or ⌘C.

### Input rules

```text
M src/main.ts
A "src/new view.tsx"
D src/old.ts
packages\ui\Badge.tsx
```

- Plain paths or simple M, A, D, T and ?? status prefixes. Deletion takes precedence. For a rename or copy use a new path, tab-separated `R100` or `C100` with old and new paths, or `R  old.ts -> new.ts`. Quote an entire path if it starts with a status-like word. Resolve conflicts and convert escaped or binary listings to plain paths first.
- Root files are .ts, .tsx, .mts and .cts, including declaration files. Review skipped lines for other extensions, deleted files and exact duplicates. Use the same spelling and case throughout.
- Both slash styles work. Use ordinary relative paths without parent steps, wildcards, drive letters, control characters, reserved device names or shell punctuation. Directories and output paths must be unique. No output may replace any supplied base.
- Up to 16 rules, 2,000 lines and 65,536 UTF-16 units of input text. Each path is limited to 512 units and a segment to 255. The generator cannot determine whether a path exists, is a symlink, or belongs to a project. Verify before use.

## What the check means

The generated `extends` and `files` paths start at the proposed output directory. An empty `include` replaces inherited globs and `files` replaces inherited roots. Options defined by a base keep their usual TypeScript resolution rules. Imported modules and ambient types may still enter the program. Add any global declarations that would otherwise only be picked up by a glob. A focused check can miss errors elsewhere, including in consumers of the changed files. See the [TSConfig reference](https://www.typescriptlang.org/tsconfig/).

[Project references](https://www.typescriptlang.org/docs/handbook/project-references.html) are not inherited. Prefer a leaf config over a solution file. `composite` can report TS6307 for imported implementation files missing from the list. The tool does not rewrite the project graph or disable those checks. Verify the whole project before shipping. [noEmit](https://www.typescriptlang.org/tsconfig/noEmit.html) suppresses normal compiler output. [Incremental build information](https://www.typescriptlang.org/tsconfig/tsBuildInfoFile.html) can still be written when you run the compiler. Check for conflicting inherited options or cache paths.

## Optional local assistant or CLI

The HTML works on its own. For Node.js 20+, extract `LXProjectGraftlet-Adapter.zip` into a new folder. From there use `node main.cjs` for MCP stdio or `node main.cjs --plan` for a single JSON object via stdin. In the source tree use `node adapter/main.cjs`. All runtime code is included apart from Node itself.

In the client's local stdio server settings, enter `node` and the absolute path to the extracted `main.cjs` as a separate argument. If your client uses this JSON shape, add the entry manually and replace the placeholder. Do not replace your full settings.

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

After [MCP initialization](https://modelcontextprotocol.io/specification/2025-11-25/basic/lifecycle) with version `2025-11-25`, send one line:

```json
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"plan_typecheck","arguments":{"changes":"M src/main.ts\nD src/old.ts"}}}
```

Expect one group at `result.structuredContent.groups[0]`. Its `output` is `tsconfig.check.json`. The skipped list contains the deletion. The same config is included as an embedded JSON resource. Save it through your client or copy the `config` object.

```json
{
  "extends": "./tsconfig.json",
  "compilerOptions": { "noEmit": true },
  "files": ["./src/main.ts"],
  "include": []
}
```

For the full handshake, multi-project example, input limits and CLI usage see [adapter instructions](adapter/README.md). Standard output is reserved for protocol frames in server mode. No shell commands, scans, writes or compiler invocations are performed.

## Privacy and language

The offline page uses only the paths you type. It saves an explicit English or Simplified Chinese choice locally when storage is available. First use and unknown values use English. Reloading resets the work to the sample. Exports and clipboard actions require a click. The adapter accepts `--lang zh-CN` or `--lang en` per process. Language never changes paths, field names, reason codes or config JSON. A connected assistant may transmit inputs according to its own settings.

## Rebuild and verify

Run `node build.cjs` from the source root to regenerate the standalone HTML. Run `node --test tests/core.cjs` and `node --test tests/adapter.cjs` using Node.js 20+. [Test notes](docs/testing.md) cover browser commands, the optional compiler fixture and platform limits. [Rights](RIGHTS.md) describes compatibility and licensing.
