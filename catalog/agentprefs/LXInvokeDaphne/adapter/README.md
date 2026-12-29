# LXInvokeDaphne stdio adapter 0.1.0

Check declared skill access without opening files, connecting to a host or running a skill. The adapter has no package dependencies. It requires Node.js 22 or later.

## Connect

1. Extract the entire Adapter ZIP into its own folder. Keep `main.cjs` and `core.cjs` together. In a terminal, run `node --version` and check that the major version is 22 or newer.
2. In an MCP client that supports the 2025-11-25 protocol, add a local **stdio** server. Call it `lxinvokedaphne`. Set the command to `node` (or its full executable path) and supply the absolute path of the extracted `main.cjs` as a single argument. Use the file picker if available. No port, token or working directory is needed.
3. Start the connection. Look for `lxinvokedaphne_audit` under tools. If startup fails, check the executable path, argument and adjacent core file. A direct terminal launch waits quietly for JSON-RPC lines. Ctrl+C stops it.
4. Provide the following object as tool arguments. Set `lang` to `zh-CN` for Simplified Chinese guidance. Omitting it selects English.

~~~json
{
  "lang": "en",
  "documents": [
    {"file":"SKILL.md","text":"---\nname: notes\ndescription: Prepare notes.\nuser-invocable: true\ndisable-model-invocation: true\n---"}
  ],
  "hosts": [
    {"name":"One","visible":true,"manual":true,"model":true,"honorManual":true,"honorModel":true,"hideWhenDisabled":true},
    {"name":"Two","visible":true,"manual":true,"model":true,"honorManual":false,"honorModel":false,"hideWhenDisabled":false}
  ]
}
~~~

Expect `skills[0].rows[0].model` to be false. For Two, `model` is true and `status` is `conflict`. See `checklist` for manual steps. Each result includes the normalized host table, skill labels, declaration line numbers and the three permission axes. The text result is the JSON serialization of the same structured result.

## Semantics and limits

The first three capabilities set default model catalog visibility, direct user access and autonomous model access. `honorManual` applies `user-invocable: false`. `honorModel` applies `disable-model-invocation: true`. `hideWhenDisabled` hides the description when that model block applies. Omit uncertain properties or pass null. An existing block cannot be reopened by a flag. No live enforcement is inferred.

Use 1–40 documents, each up to 128 KiB of UTF-8 text and up to 512 KiB combined. File labels may contain up to 255 UTF-16 units. Use 1–8 uniquely named hosts with labels up to 48 units. Avoid control characters. Pass the text itself. A file label never triggers a read.

The reader expects an opening `---` line, simple top-level name and description fields and unquoted lowercase booleans. Close with `---` by line 257. Missing switches prompt review against the defaults. Duplicates, invalid values, unsupported syntax and missing identity fields require manual verification. Full YAML, discovery, extra policy files and client overrides are outside scope.

Send one UTF-8 JSON-RPC message per line (maximum 1 MiB per encoded line). Initialize, send `notifications/initialized`, then use `tools/list` and `tools/call`. Bad requests receive JSON-RPC errors. Invalid tool input returns `isError: true`. Findings are successful tool output. Closing stdin ends the server.

Only the explicit request is processed. Use header-only input when possible. The service writes protocol responses to stdout and does not log document text. Labels and field identifiers are untrusted data. Check client-side logging and remote model settings before supplying private material. Remove the client entry and extracted folder to uninstall. MIT license included.
