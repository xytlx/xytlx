# LXBudgetTansy

Pack a conversation into a token budget without splitting turns or losing a tool result. Pin the messages that matter, set aside space for the reply, and inspect what was left out before copying the result.

[简体中文](README.zh-CN.md) · Version 0.1.0 · [MIT](LICENSE)

## Open the workspace

Double-click **LXBudgetTansy.html** in a current desktop browser. The single file runs offline without installation, a server, or an account.

1. Try the **Sample**. Click a row for details. Pin turn 02 and watch the remaining space change from 878 to 304 tokens. The example counts are illustrative.
2. Choose **Import JSON**, paste a message array or the plan below, or choose a UTF-8 JSON file. Select **Apply**. Invalid input leaves your previous plan intact. **Undo import** restores one previous workspace. Use **Edit input** to adjust messages, attachments and counts.
3. Set **Context window** and **Reply reserve**. Use the pins to include system messages and require turns. Inspect **Omitted** before sending. A large latest turn can be skipped unless pinned.
4. Choose **Review output** → **Copy JSON** or **Save JSON**. The default file `messages.json` contains an object with a `messages` array. **Full report** adds decisions, counts and attachment metadata. A report is for inspection. Keep the original input if you want to repack it.

The first launch is in English. Choose English or 简体中文 without changing your data. Press **Alt+/** to find actions, **Enter** to focus an action, or **Esc** to return.

![Offline conversation and token budget](docs/preview.png)

## Try a small plan

```json
{
  "window": 100,
  "reserve": 30,
  "fixedSystems": [1],
  "requiredTurns": [2],
  "messages": [
    {"role": "system", "content": "Use metric units.", "tokens": 10},
    {"role": "user", "content": "Review the old log.", "tokens": 25},
    {"role": "assistant", "content": "There was a gap in May.", "tokens": 25},
    {"role": "user", "content": "Draft a checklist.", "tokens": 20}
  ],
  "attachments": [
    {"turn": 2, "name": "scope.txt", "text": "Visit six sites.", "tokens": 15}
  ]
}
```

The system and second turn use 45 tokens including the attachment. The first turn needs 50. Only 25 remain after reserving 30, so the first turn is omitted. With a window of 74, the required content exceeds the budget by one token and export is blocked.

## Input rules

| Field | Meaning |
| --- | --- |
| `window`, `reserve` | Whole tokens. A bare array or a plan without a window starts at 4,096 with 1,024 reserved in the browser. With an explicit window, reserve defaults to 0. |
| `messages` | Start with optional `system` entries. Each `user` begins a turn and owns all following `assistant` and `tool` entries until the next user. Content is plain text. Optional `name` and `tokens` are supported. |
| `fixedSystems` | One-based numbers among leading system entries. All are fixed by default. An unpinned system entry is excluded. |
| `requiredTurns` | One-based user turn numbers. Pin the current request if you need it. Defaults to none. |
| `attachments` | Each entry has a one-based `turn`, a `name`, and `text` or `tokens` or both. A text attachment appends two line breaks, the bracketed name, a line break and its text to a copy of the user message. A token-only reference reserves space without embedding a file. Supply the original separately. |

A calling assistant can set `content` to null and supply `tool_calls`. Each call has a unique string `id`, type `function`, and a `function` object with `name` and string `arguments`. Each call needs one consecutive tool result with matching `tool_call_id`. Parallel results can arrive in any order. Incomplete exchanges are rejected. See [the example](web/sample.json).

The packer subtracts the reply reserve and mandatory groups first. It tries remaining turns newest first, skips those that do not fit, and restores source order. A shortfall is measured when that turn was tried. This greedy strategy can leave gaps. Review dependencies between turns. If mandatory groups overflow, unpin one, reduce the reserve or increase the window.

Use explicit nonnegative `tokens` including formatting costs. Otherwise **≈** indicates an estimate. Each missing message count adds four tokens plus estimates of content, name, tool ID and serialized calls. Each text segment counts one per four ASCII characters and one per other Unicode code point, rounded up. Attachment estimates include the added separator and filename. Verify with your model's tokenizer and allow for request templates and tool definitions. There is no model inspection, memory sizing, live generation or binary file extraction.

Plans allow up to 2,000 messages, 500 attachments, 128 calls per assistant message, 256 characters per name or ID, and 1,000,000,000 per token field. The window must be positive. Keep input within 2 MiB and compact normalized JSON within 1 MiB. Unsupported fields or multimodal content require conversion to this format first.

## Optional MCP server

1. Extract **LXBudgetTansy-Adapter.zip** to its own folder. Keep `main.cjs` and `core.cjs` together. Run `node --version` and confirm Node.js 22 or newer.
2. Add a local stdio server to an MCP client. Set its command to `node` and its argument to the full path of the extracted `main.cjs`. For clients using `mcpServers`, merge this entry after replacing the placeholder. Use forward slashes or escape backslashes in JSON.

```json
{
  "mcpServers": {
    "lx-budget-tansy": {
      "command": "node",
      "args": ["<absolute path to extracted main.cjs>"]
    }
  }
}
```

3. Reconnect and select `budget_tansy_pack`. Use the example plan as the tool arguments. Expect `used: 45`, `remaining: 25` and two output messages. Check `ok`, `omitted` and `references`. See the [adapter guide](adapter/README.md) for stdio testing and language selection.

## Privacy, updating and testing

The page reads only files you select. Copy and download are explicit actions. Only the chosen language goes into local browser storage when available. Reloading resets the conversation. The service uses stdin and stdout without network requests, credentials, input logs or access to attachment paths. An MCP host can process or transmit results under its own settings. Review sensitive content before use.

Keep a copy of the HTML and adapter folder to roll back. Replace the complete adapter folder together and restart the client. No migration or background service is required.

From the source folder, run `node build.cjs` and `node --test tests/core.cjs tests/adapter.cjs`. See [testing](docs/testing.md) for browser replay, environments and limitations. [Rights and compatibility](RIGHTS.md).
