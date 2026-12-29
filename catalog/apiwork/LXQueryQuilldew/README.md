# LXQueryQuilldew 0.1.0

Turn OpenAPI query examples into an encoded relative URL. Choose which parameters to include, inspect the source of each value and replay your selections without making an API request.

[简体中文](README.zh-CN.md) · [MCP setup](adapter/README.md) · [Test notes](docs/testing.md)

![Query editor with three parameters selected](docs/preview.png)

## Open the desktop tool

1. Save **LXQueryQuilldew.html** and double-click it in a current desktop Chrome or Edge browser. The demo opens in English. Try **Fill examples** or edit the region and watch the URL change.
2. Click **Import JSON**, choose a local UTF-8 file or paste JSON, then **Apply JSON**. This replaces the document. Select a method and path on the left. Alternatively paste this example.

```json
{"openapi":"3.1.0","info":{"title":"Field Guide","version":"1"},"paths":{"/birds":{"get":{"parameters":[{"name":"region","in":"query","required":true,"schema":{"type":"string"},"examples":{"coast":{"value":"North & West"}}},{"name":"limit","in":"query","schema":{"type":"integer","default":25}}]}}}}
```

3. Select **Example · coast**. The preview reads `/birds?region=North%20%26%20West`. The unchecked limit is omitted. Check it to include `&limit=25`. A suggested value becomes active only after a selection, check, edit or bulk fill. Unchecking keeps the draft. **Clear** resets the current operation.
4. Use **Sources** to check encoded fragments and pointers. **Copy URL** includes the literal path and **Copy query** starts with `?`. When clipboard access is unavailable, copy manually from the dialog.
5. **Export sample** downloads JSON with the method, path, values, origin records and encoded output. Load the same specification, then import this JSON to replay the selections. Check the preview again if serialization rules have changed. A changed named value blocks replay.

Use plain text for strings and JSON for other types. **Fill examples** enables unchecked rows, keeping existing drafts, otherwise choosing the first example or default. Required values must be present and non-empty. Use Alt+/ to find an action, Enter to focus it and Esc to return. Switching English or 简体中文 keeps drafts. Only an explicit language choice is stored. Reloading discards documents and edits. Export before replacing a document or reloading.

## Supported inputs

OpenAPI 3.0 and 3.1 JSON with paths, up to 2,000,000 UTF-8 bytes. Path parameters declared in the query location are inherited. Operation-level query parameters replace same-name path-level query parameters. Local JSON pointers are followed for path items, parameters, schemas and named examples. Reference siblings are ignored. Parameter examples, schema examples and schema defaults remain distinguishable.

| Style | explode | Supported value | Example fragment |
| --- | --- | --- | --- |
| form | true (default) | scalar, array, flat object | `tag=a&tag=b` or `x=1&y=2` |
| form | false | scalar, array, flat object | `tag=a,b` or `pos=x,1,y,2` |
| spaceDelimited / pipeDelimited | false | array | `tag=a%20b` or `tag=a%7Cb` |
| deepObject | true, explicit | flat object | `pos%5Bx%5D=1` |

Values are UTF-8 percent-encoded. Spaces use %20. Form commas are structural. Ambiguous separators and cross-parameter key collisions are rejected. No server prefix or path substitution. No YAML, external references, allowReserved passthrough, content parameters, nulls, empty or nested collections, schema composition or full schema validation. Standalone scalar types are checked. Avoid high-precision numbers and duplicate JSON keys. Limits include 64 levels, 100,000 nodes, 1,000 operations, 256 parameters per operation, 80 suggestions per parameter, 16,384 JSON characters per value and 128 KiB per query. Expansion is bounded. Split large documents.

## Offline use and verification

The page needs no runtime installation, accounts, extensions, site access or remote resources. It reads chosen files and writes the clipboard or downloads only on action. Sample files and clipboard text may contain sensitive values. Check them before sharing. The optional local MCP service uses Node.js 22+ with no packages. See [adapter setup and a complete host configuration](adapter/README.md). A host has its own data policy.

From the source folder on Node.js 22+ run `node build.cjs`, `node --test tests/core.cjs` and `node --test tests/adapter.cjs`. Browser tests are separate and require Playwright. Keep an earlier copy to revert. Remove the host entry and files to uninstall. MIT, copyright 2026 xytlx.
