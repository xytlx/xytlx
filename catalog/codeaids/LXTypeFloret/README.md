# LXTypeFloret

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Turn strict JSON into TypeScript declarations and copy a union of the values actually used in a field. Keep an assistant or code editor in sync with your configuration without maintaining a second list by hand.

[简体中文](README.zh-CN.md) · 0.1.1 · [MIT](LICENSE)

![Offline workspace with the selected agent modes](docs/preview.png)

## Start in a desktop browser

1. Double-click `LXTypeFloret.html`. A synthetic example opens immediately. No server, sign-in, installation or internet connection is needed.
2. Choose **Open JSON**, or select all text in the editor and paste a configuration. Pick a field, for example `$.agents[*].mode`. The strip compares its broad type with its literal values.
3. **Copy type** copies just the exact `SelectedValue` alias. **Copy** and **Save .d.ts** include the current declaration and, for a non-root path, its alias in the same precision. If clipboard access is denied, use the selected text and Ctrl+C or ⌘C.

Import the exported types with `import type { Config, SelectedValue } from "./Config"` when both are present. Change the type name before export if your project already has a Config. These are type aliases for a snapshot. Regenerate after edits to the configuration. No runtime value, validator or compiler modification is created.

## How to read the result

- **Exact** keeps literal values. **Broad** shows their primitive types. **Tuple** preserves length and position. **Array** merges records into a `ReadonlyArray`, marks absent properties with `?` and can admit combinations absent from the sample. Both strategies use readonly properties. Empty arrays become `readonly []` or `ReadonlyArray<never>`.
- Type a path and press Enter. Use `$` for the root, `.key` for simple names, `["a.b"]` for unusual keys, `[0]` for an index, and `[*]` for array elements. For a list of string values select `$.modes[*]`. No filters, expressions, file paths or recursive operators are interpreted.
- Missing properties are skipped when extracting observed values. An explicit `null` remains. An empty wildcard result yields `never`. Object selections merge object fields. Equal literal tokens can also light up elsewhere in the preview. Syntax coloring is limited to previews of 60,000 characters per pane.
- Strict UTF-8 JSON only. No BOM, comments, duplicate keys, trailing commas or expressions. Integers must be safe JavaScript integers. Decimals must round-trip through the shortest decimal form of a finite JavaScript number. This does not guarantee exact binary representation. Quote identifiers when digits must be preserved. Formatting normalizes spelling, whitespace and numeric key order.
- Limits are 40 container levels, 10,000 JSON values, 262,144 UTF-16 code units, 2,048 units per selector and 1 MiB per picked file. Type names start with A–Z and contain up to 64 ASCII letters, digits or underscores. `SelectedValue` and `ReadonlyArray` are reserved.

## Connect an assistant manually

Only the adapter requires Node.js 20+. Extract `LXTypeFloret-Adapter.zip` together. In a client with local MCP stdio support choose command `node` and put the absolute path to the extracted `main.cjs` in the first argument. For Chinese descriptions add two arguments, `--lang` and `zh-CN`. No client settings are changed for you. To start from source run `node adapter/main.cjs`, or `node main.cjs` in the extracted adapter. A quiet terminal is expected while waiting for protocol lines. Use `--help` for help.

Send these UTF-8 lines in order, waiting for the initialize response before sending the notification. The client normally handles initialization. The `json` argument is a string containing the unparsed configuration, so duplicate keys and unsafe numbers can be detected.

```json
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"demo","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/list"}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"generate_types","arguments":{"json":"{\"agents\":[{\"mode\":\"read\"},{\"mode\":\"write\"}]}","path":"$.agents[*].mode"}}}
```

The text in result 3 is

```ts
export type SelectedValue = "read" | "write";
```

Omit `path` for the full declaration. Optional arguments are `mode` (default `tuple` or `array`) and `name` (default `Config`, root only). The adapter returns exact types. See [adapter details](adapter/README.md).

## Privacy, testing and updates

The page reads only text you enter and files you select. It stores only an explicit English or Simplified Chinese preference if browser storage works. English is the initial and fallback language. Keep a separate copy of your JSON before closing or refreshing. No telemetry or remote resources. The adapter uses standard streams only. Generated types can reveal secrets, and your assistant may forward its inputs and outputs. Share only reviewed samples.

Keep an older folder to roll back. Replace the standalone page or extract an entire new adapter into a separate folder. No data migration is required. `LXTypeFloret-Source.zip` contains the source, tests and preview. To rebuild use `node build.cjs`. To test use `node --test tests/core.cjs tests/adapter.cjs`. See [test coverage and platform limits](docs/testing.md) and [rights](RIGHTS.md).
