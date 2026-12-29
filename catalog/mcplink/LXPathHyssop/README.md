# LXPathHyssop

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Find out why a launcher such as npx is visible in a terminal but missing from an assistant, or why they choose different copies. Compare two sanitized PATH snapshots against known files, trace the first candidate and try a different order without touching your system.

[简体中文](README.zh-CN.md) · [Adapter instructions](adapter/README.md) · [Test notes](docs/testing.md)

![Two search paths for npx and their first listed matches](docs/preview.png)

## Pick an entry point

- **LXPathHyssop.html** opens directly in a recent desktop browser. Double-click the file for the complete offline workbench. No server or Node installation is required for this mode.
- **LXPathHyssop-Adapter.zip** contains a standalone CLI and local MCP stdio server for Node 20+. Extract all files together.
- **LXPathHyssop-Source.zip** contains the source, the built HTML, adapter, docs and tests. SHA256SUMS.txt lists the three file hashes.

## Run a comparison

1. Open the sample menu and choose **Sample · Missing folder**. Notice that the assistant has no listed match. Choose **Try terminal first** and both sides reach the same file. **Undo step** returns to the original result.
2. For real work choose **Clear**. Provide a filename, a platform, and the terminal and assistant PATH values from the same machine. Remove private names consistently on both sides and in the executable list. Do not paste a complete environment, logs, tokens or credentials.
3. Add known, available executable paths, one absolute file per line. If you have none, you can still compare the directory orders. Press **Compare paths** or Ctrl+Enter. Use **Details** to inspect shadowed matches, skipped suffixes, duplicates and session hints. Arrows move assistant directories to the front of the preview. **Edit preview** accepts another PATH. No change is applied to either environment.
4. **Export** offers a JSON report with names masked by default. It still reveals counts, order, platform and flags. An unmasked case preserves original values and the most recent trial for **Import JSON**. Keep it private. Browser storage is used only for an explicit choice of English or 简体中文. When unavailable or invalid, a new session starts in English. Closing the page loses unsaved work.

## Try the adapter

The following JSON is also a valid browser import. Use UTF-8 and keep input within 256 KiB.

~~~json
{"platform":"posix","command":"npx","terminal":"/opt/node/bin:/usr/bin","assistant":"/usr/bin","files":["/opt/node/bin/npx"],"trial":"/opt/node/bin:/usr/bin"}
~~~

After extracting the adapter, save the example as case.json in that folder. Open PowerShell 7 there and run `Get-Content -Raw -Encoding utf8 ./case.json | node main.cjs compare`. The [adapter guide](adapter/README.md) covers other shells, all arguments, schema limits and complete protocol startup. Use `node main.cjs --help` for help.

For an assistant, add a local MCP stdio entry manually. Choose node as the executable and pass the absolute path of main.cjs as its first argument. For source builds the command is `node adapter/main.cjs` from the source root. If the assistant cannot find node, point it at a trusted Node executable by full path. Use `--lang zh-CN` for Chinese descriptions and explanations. Reconnect, discover compare_paths and send the example as its arguments. After the MCP 2025-11-25 handshake the equivalent request is

~~~json
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"compare_paths","arguments":{"platform":"posix","command":"npx","terminal":"/opt/node/bin:/usr/bin","assistant":"/usr/bin","files":["/opt/node/bin/npx"],"trial":"/opt/node/bin:/usr/bin"}}}
~~~

The returned JSON text gives before.outcome of terminalOnly and a null assistant hit. The trial yields after.outcome of same and /opt/node/bin/npx on both sides. No real system commands are launched.

## Model, privacy and limits

Windows compares directories in order using semicolons, optional whole-entry quotes, case folding and slash normalization. A filename with a dot is literal. Otherwise the default PATHEXT order within a directory is .COM;.EXE;.BAT;.CMD. POSIX is case-sensitive and uses colons. The two snapshots share the same platform, filename, suffix policy and candidate list. Trim accidental whitespace and supply literal absolute filenames without shell quoting. For a separate downstream dependency, make another comparison.

Only submitted strings are evaluated. Missing or unresolved data cannot prove a file is absent. Relative paths, empty entries, parent traversals and unknown variables are left unresolved. Folder names like tmp or fnm_multishells are heuristics. No filesystem search, PATH collection, network request, shell startup, alias expansion, permission check, link resolution, command execution or configuration change occurs. The browser reads a file only through your selection. An MCP host may retain inputs. Masking the output cannot undo sending them.

## Build and check

From an extracted source directory, run `node build.cjs` to recreate LXPathHyssop.html with Node built-ins. Run `node --test tests/core.cjs` and `node --test tests/adapter.cjs`. See [testing](docs/testing.md) for browser checks and platform coverage. Version 0.1.1 is the initial release. Remove the local files and any manually added client entry to stop using it. There is no background service to uninstall.

[MIT License](LICENSE) · [Rights and compatibility](RIGHTS.md)
