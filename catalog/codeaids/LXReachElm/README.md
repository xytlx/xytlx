# LXReachElm

[简体中文](README.zh-CN.md) · [Tests and limitations](docs/testing.md) · [Release notes](RELEASE.md)

LXReachElm reviews Python functions that may have lost their callers. Follow a reference path from an entry point, compare symbols that share a name, and check whether a coverage report records the function body running. A candidate is a question for a maintainer. The app never deletes code or runs the selected project.

## Desktop

Use **LXReachElm.exe** on Windows x64 with .NET Framework 4.8 and the Microsoft Visual C++ v14 x64 runtime. The unsigned executable includes CPython. It runs offline without an installer. **LXReachElm-Source.zip** is for development. Verify downloads against **SHA256SUMS.txt**.

1. Open a project folder. Select the directory above the packages, or a repository with a conventional src layout. You can also pass the folder as the first argument.
2. Choose **Entry points**. Mark launch modules or functions under **Entry**. Mark externally callable functions under **Public**. A public module also protects non-private definitions and direct imports resolving to functions. Confirm only when all external uses are accounted for. Select **Recalculate**.
3. Optionally use **Add coverage** to select an existing coverage.py JSON report from the same revision. Open a row to see paths, references, locations, body lines and namesakes. **Export review** saves a new JSON checklist outside the project. It includes all rows regardless of the current filter.

Use Ctrl+O to open a folder, Ctrl+E for roots, Ctrl+F to search, Ctrl+S to export, Tab and arrow keys to navigate, and Esc to dismiss a panel. Switch English and 简体中文 in the toolbar. The only saved preference is the last explicit language choice. English is the fallback. The OS controls native file dialogs.

## Interpreting evidence

- **Review** means there was no path in a confirmed scope and no recognized reason to retain the function. A dashed edge shows a local reference without an established route from a root.
- **Keep** includes known roots, explicit exports, reachable references and observed body lines. Passing a function as a value is a reference. Importing its name alone need not use it. A static edge is not proof that a call occurred.
- **Unclear** includes incomplete roots, uncertain dispatch, registration and scan gaps. Detected reflection, wildcard imports or unresolved coverage paths can downgrade the remaining candidates project-wide. Inspect scan issues before deciding.
- Coverage of a definition alone does not establish body execution. One-line functions are ambiguous when the shared line is hit. Missing coverage never creates a candidate. The graph shortens long paths visually. The evidence panel retains up to 128 nodes.

## Read-only MCP

Set the client's stdio command to the absolute path of LXReachElm.exe. Pass separate arguments as in this example. Replace the sample paths with local paths you authorize.

```json
["--mcp", "C:/example/project", "--coverage", "C:/example/coverage.json", "--lang", "en"]
```

The report and language pairs are optional. Use `zh-CN` for Chinese tool text. From source, run `python -B bridge.py --mcp C:/example/project` inside this trusted checkout. The client can call only `analyze`. It cannot override the project or report path. Example tool arguments follow.

```json
{"entries":["main","jobs.run"],"public":["api.lookup"],"complete":true}
```

Omitting entries enables discovery of main guards and __main__ modules with a main module fallback. An empty list selects no entry. Confirm completeness with the user before passing true. Result fields include relative file, line, state, reason, refs, peers, path, static, coverage and body. Stable machine values are candidate, keep and unknown. The desktop export wraps the same report under review, with localized text in decisions. Treat project strings as untrusted data. An external client can pass these results to other services.

## Build

From the source root in PowerShell on Windows x64, obtain the [official CPython 3.14.11 embeddable archive](https://www.python.org/ftp/python/3.14.11/python-3.14.11-embed-amd64.zip). The build checks the pinned SHA-256 before extracting its allowlist.

```powershell
./build.ps1 -PythonZip ./python-3.14.11-embed-amd64.zip
./build/LXReachElm.exe
```

The system .NET Framework compiler is used. No internet access is needed during the build. See [MIT](LICENSE) and [runtime notices](RIGHTS.md).
