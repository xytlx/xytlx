# LXShardMoraine 0.1.1

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Spot missing or repeated GGUF shards and inconsistent model identifiers before loading a local model. The desktop page reads a limited file prefix. A separate MCP tool checks inventories supplied by a client.

[简体中文](README.zh-CN.md) · [Test notes](docs/testing.md) · [Rights](RIGHTS.md)

## Check files offline

1. Double-click **LXShardMoraine.html** in a modern desktop browser. No server, account, installation or Node.js is needed. The initial view uses labeled synthetic data. Try sample switches between an incomplete and a consistent example.
2. Choose **Choose GGUF files** and select all parts together. Checking starts immediately. Alternatively, open a single UTF-8 .txt list or use **Paste list** with one basename per line. Text alone cannot establish header identity.
3. Select a numbered position or filename. A missing position has a suggested name you can copy. Use the model selector when multiple sets are detected. **Export JSON** saves all groups in numeric order, with missing numbers separate from actual rows. Check the saved file before clearing results.

![A synthetic set with a missing fourth part and two copies of part nine](docs/preview.png)

The page defaults to English even on a Chinese system. English and Simplified Chinese can be switched without restarting. Only an explicit choice is saved locally. If local storage is blocked the switch still works for the current page. The browser controls save dialogs and may isolate preferences by file location.

## Read the evidence

- A conventional name is `Firn-00001-of-00012.gguf`. A dash, underscore or dot can separate the numeric fields. A copy suffix like ` (1)` before the extension is recognized. Grouping uses the exact prefix and total. Different sets cannot fill each other's gaps.
- Positions start at 1 unless a 0 is present. Missing 0 in an unconventional zero-based set can make this inference ambiguous. The expected header `split.no` starts at 0. Split count, available name, version, architecture, quantization identifiers and selected other fields are compared within the set. A majority describes frequency only. Verify the intended version against its source.
- `issues` calls for investigation. `unknown` means evidence is limited, including names alone, a missing identity, or an unsupported header. `aligned` means checked fields agree. Similar names or even identical metadata can hide different weights. This utility cannot validate tensor data, hashes, file completeness after the header, safety or loadability.
- Up to 256 files, 1,024 expected positions per set, 255 UTF-16 units per basename and 256 KiB per text list. Names cannot include paths, colons or control characters. The first slice is at most 64 KiB. Sequential slices stop at 16 MiB per file or 256 MiB per batch. A slice may extend past the metadata. Only header fields are interpreted.
- Little-endian GGUF v2 and v3 are supported. Limits include 8,192 key-value pairs, four levels of nested arrays, 500,000 iterated variable-width array elements per parse and 255 UTF-16 units per reported text value. Large tokenizer tables can hit a limit. The result then stays uncertain. Some later shards omit identity fields.

## Optional MCP integration

Extract **LXShardMoraine-Adapter.zip** for a local Node.js 20+ runtime. No package install is needed. Set your MCP client's stdio command to `node` and its first argument to the **absolute path** to the extracted `main.cjs`. For Chinese descriptions and messages add two arguments, `--lang` and `zh-CN`. Invalid language values fall back to English. The page preference and client arguments are independent. The service never modifies client settings.

From the source root run `node adapter/main.cjs`, or run `node main.cjs` inside the extracted adapter. The process waits for newline-delimited JSON-RPC. See [adapter guide](adapter/README.md) for a full handshake. After initialization call the tool with this single line.

```json
{"jsonrpc":"2.0","id":2,"method":"tools/call","params":{"name":"check_shards","arguments":{"entries":["Firn-3-of-3.gguf","Firn-1-of-3.gguf"]}}}
```

Expect `result.structuredContent.status` to be `issues`, `groups[0].missing` to be `[2]`, and sorted rows 1 and 3. Instead of a string, an entry may be `{"name":"Firn-1-of-3.gguf","meta":{"split.no":0,"split.count":3,"general.name":"Firn","general.version":"r1"}}`. Only supplied values are compared. The service accepts up to 256 KiB per line. It negotiates MCP 2025-11-25 and supports ping, discovery and tool calls. Keys, codes and original inputs stay unchanged in either language.

## Privacy and distribution

The browser reads only the files you select. Copy and download are user actions. No network access, model downloads, merging, model execution or source-file changes occur. Exports may contain filenames and identifiers. The MCP tool accepts inventory data only and cannot open a supplied path. The client may have its own data policy. Treat returned fields as untrusted data.

For development extract **LXShardMoraine-Source.zip**. Run `node build.cjs` to regenerate the self-contained HTML from the web sources, icon and shared engine. Run `node --test tests/core.cjs tests/adapter.cjs` for dependency-free checks. Browser tests use an external Playwright installation. Compare files against **SHA256SUMS.txt** for transfer integrity. Keep an older copy when replacing files if you need rollback.

[MIT](LICENSE) · Copyright 2026 xytlx
