# LXSyntaxMyrtle

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Check a batch of model replies against one JSON schema, jump to each failing field and export the replies that passed. [简体中文](README.zh-CN.md)

## Start offline

Double-click **LXSyntaxMyrtle.html** in a current desktop Chrome or Edge browser. The page runs directly from disk. No account, network connection, server, permissions prompt or installation is required.

1. Inspect the six fictional plant records. Select the second issue on reply 02. Change `"7"` to `7` and `"shade"` to `"medium"` under **Edit reply**. Select **Recheck**. **Restore** brings back the source text.
2. Choose **Edit schema** to paste a schema or open a UTF-8 file. Apply it, then choose **Import replies**. Replace the sample batch or explicitly append. Select a single JSON value, a JSON array whose elements are separate answers, or JSONL with one answer per line. If one answer is an array, use **Single reply**. An invalid array blocks import. In JSONL even a blank internal line becomes a failed reply, keeping later line numbers aligned.
3. Select **Needs review**, choose a reply and click a finding. Review the highlighted value against the tree, edit and recheck. The tree shows up to 300 fields and a representative array item per level. The source viewer shows up to 500 lines around a selection. Use the editors for the full text.
4. **Export** offers the schema, a report, passing JSON values as an array and review records with reply numbers, current text and original text. Exports cover the entire batch. Keep your source files and export before closing.

![Inspecting a reply alongside its schema](docs/preview.png)

Only explicitly selected files are read. The page never writes to the originals. Only an explicit language choice is stored locally where available. Fresh and invalid preferences start in English. The page remains usable if storage is blocked. Reports and downloads can contain input values. Review them before sharing.

## Optional automation

Extract **LXSyntaxMyrtle-Adapter.zip** for command-line or assistant use. The page works independently.

### CLI and MCP

Use Node.js 20 or newer. There are no runtime packages to install. Open a terminal in the extracted adapter folder. In a source checkout, run `cd adapter` first.

```sh
node main.cjs --help
node main.cjs check < sample.json
node main.cjs check --lang zh-CN < sample.json
```

These redirects work in Command Prompt and POSIX shells. In PowerShell use `Get-Content -Raw -Encoding utf8 sample.json | node main.cjs check` with UTF-8 pipeline output. CLI input is one object on stdin. The included sample is equivalent to

```json
{"schema":{"type":"object","required":["score"],"properties":{"score":{"type":"integer","minimum":0,"maximum":10}},"additionalProperties":false},"replies":["{\"score\":8}","{\"score\":\"8\"}","{}"]}
```

Expect 3 results. Reply 1 passes. Reply 2 has a type error at `/score`. Reply 3 is missing `/score`. Each element in `replies` is the original **text** of one reply, including any quotes needed for a JSON string. Exit 0 means a completed report even if replies failed. Invalid jobs exit 2.

For a desktop assistant that supports [MCP stdio](https://modelcontextprotocol.io/specification/2025-11-25/basic/transports), add a server manually. Set the command to `node` and the first argument to the absolute path to the extracted `main.cjs`. In a source tree that file is `adapter/main.cjs`. Keep a path containing spaces in one argument. Leave out `check`. To request Chinese add two arguments, `--lang` and `zh-CN`. English is the default, including for an invalid language. The setting lasts for this process. Save it in the client arguments if desired. No client settings are changed automatically.

Start the server in the client and select `validate_replies`. Supply the sample object above as tool arguments. To verify without a client, run `node main.cjs` and send these UTF-8 messages in order, one per line, waiting for each request's response. The initialized notification has no response.

```jsonl
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"local-review","version":"1.0"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/list"}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"validate_replies","arguments":{"schema":{"type":"object","required":["score"],"properties":{"score":{"type":"integer","minimum":0,"maximum":10}},"additionalProperties":false},"replies":["{\"score\":8}","{\"score\":\"8\"}","{}"]}}}
```

The call returns `structuredContent` with `total: 3`, `passed: 1`, `failed: 2` and an ordered `results` array. The same report is JSON in `content[0].text`. Invalid arguments or schemas give `isError: true`. An invalid reply is a finding in a successful tool call. Unknown methods and malformed frames use JSON-RPC errors. Only protocol 2025-11-25 is offered. The frame or CLI input limit is 1 MiB of UTF-8. Close stdin to stop.

The adapter reads stdin and writes results to stdout. It has no network, file-path input, model access, user settings or telemetry. A client can share inputs or results with its provider. Review client privacy settings before using sensitive data.

### Rules and limits

Use object schemas with the following [JSON Schema 2020-12](https://json-schema.org/draft/2020-12/json-schema-validation) subset.

- `type` accepts object, array, string, number, integer, boolean, null or a nonempty union of these. Use `["string","null"]` for a nullable string. Declare the type explicitly. Object rules alone allow non-object values.
- Nested `properties`, `required`, boolean `additionalProperties` (default true), one object schema in `items`, and nonempty `enum` with distinct JSON values. Object key order does not affect equality.
- `minLength`, `maxLength` in Unicode code points, `minItems`, `maxItems`, `minProperties`, `maxProperties`, `minimum`, `maximum`, `exclusiveMinimum`, `exclusiveMaximum`. String annotations `title` and `description` have no validation effect. The optional root `$schema` accepts only `https://json-schema.org/draft/2020-12/schema`.
- Boolean schemas, references, patterns, formats, composition and any other keyword block a run, even in unused branches. Check structure only. A pass says nothing about factual accuracy or how a model generated its output.
- Use 1–200 raw JSON texts, up to 65,536 UTF-16 units per reply and 524,288 combined. Schema size is capped at 32,768 units when compacted. Each document permits 40,000 values, 32 nested levels, keys up to 192 units, and parsed paths up to 1,024 units. One batch permits 1,000 issues and 250,000 traversal steps. Split larger batches.
- Duplicate keys, prose around JSON and code fences are rejected. Use numbers with up to 128 characters, magnitude at most 9,007,199,254,740,991 and decimal digits that survive conversion to a JavaScript number and back. Quote identifiers that need higher precision.
- Reports number replies, lines and columns from 1. [JSON Pointer](https://www.rfc-editor.org/rfc/rfc6901) indexes arrays from 0. The root is an empty string. Missing fields use their intended path and the parent object's location. Parse failures use the root and the error location. Offsets are zero-based UTF-16 units with an exclusive end. Previews may be shortened.

The page limits imported files to 2 MiB and pasted batches to 524,288 units including separators. A schema in the editor must fit 32,768 units including formatting.

## Source and checks

Extract **LXSyntaxMyrtle-Source.zip**, open a terminal in the extracted project and run `node build.cjs` to recreate the HTML from the source. Run `node --test tests/core.cjs` and `node --test tests/adapter.cjs`. See [testing](docs/testing.md) for desktop checks. This is version 0.1.1. To remove it, close the page, remove any manual assistant entry and delete the files you extracted.

[MIT](LICENSE) · [Rights and compatibility](RIGHTS.md)
