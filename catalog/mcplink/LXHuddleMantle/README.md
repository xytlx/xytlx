# LXHuddleMantle

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Pass questions, replies and receipts between separate assistants without a shared server. Each exchange stays linked to its original question. Use a local browser tab as a manual relay or connect the optional MCP stdio adapter.

[简体中文](README.zh-CN.md) · Version 0.1.1 · [MIT](LICENSE)

![Sample room with four assistants and one linked conversation](docs/preview.png)

## Open and try it

Double-click **LXHuddleMantle.html** in a current desktop browser. Everything runs offline. The sample room opens in English. Choose **简体中文** or **English** anytime. Only an explicit language selection is stored locally. Unavailable storage and invalid preferences fall back to English on the next open.

1. In the sample, type a reply and choose **Send reply**. Switch to Pixel and choose **Acknowledge** on that reply.
2. Choose **New room** for your own work. Enter a room name and comma-separated roles. Choose your role and select **New question**.
3. Choose **Export**. Check the scope and recipient. Save or copy the JSON. One thread includes its question and both sides of the exchange. The wider scope includes every conversation involving that recipient, including exchanges with other roles.
4. In a different tab, choose **Import**, select the file or paste the JSON, check the room ID and choose the expected recipient. Merge, reply, then export for the original sender. Import that return packet in the first tab.

**Export before closing or refreshing.** Tabs and processes have separate memory. Export each conversation you need. Drafts stay in this tab and are excluded from packets. A new room with the same name gets a separate ID. The assistant counts show threads. The Received and Sent filters show complete threads with a matching message. Dates and times are UTC.

## Connect an assistant

The page works without Node.js. For a client supporting local MCP stdio, extract **LXHuddleMantle-Adapter.zip** in full. Supply Node.js 20+ separately. Set the command to `node` and the first argument to the absolute path to the extracted `main.cjs`. For Chinese add `--lang` and `zh-CN` as separate arguments. Tool names, keys and message text stay unchanged. Nothing is configured automatically.

Run `node adapter/main.cjs` from the source tree or `node main.cjs` from the extracted adapter. Add `--help` to print usage. Otherwise the server waits for newline-delimited JSON-RPC on stdin.

Use `create_room` or `import_packet` first. Ask the client to call `inbox`, then `reply` or `acknowledge` on an incoming ID. Call `export_packet` for the other role, optionally restricting it by root. Pass the returned JSON object as packet along with the expected room ID and role. [All eight tools and arguments](adapter/README.md).

## Reproducible stdio example

Start a fresh server. Feed the following UTF-8 lines in order with a newline after each. The second line is a notification with no response. This example includes a complete, fictional packet.

```jsonl
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"Example","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/call","params":{"name":"import_packet","arguments":{"room":"demo","role":"Gold","packet":{"format":"LXHuddleMantle/1","recipient":"Gold","room":{"id":"demo","name":"Proof","roles":["Blue","Gold"]},"messages":[{"id":"q1","room":"demo","root":"q1","parent":null,"kind":"question","from":"Blue","to":"Gold","subject":"Map","text":"Use blue?","at":"2026-05-18T09:00:00.000Z"}]}}}}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"reply","arguments":{"room":"demo","from":"Gold","parent":"q1","text":"Yes."}}}
{"jsonrpc":"2.0","id":4,"method":"tools/call","params":{"name":"inbox","arguments":{"room":"demo","role":"Blue"}}}
```

Response 2 contains `{"room":"demo","role":"Gold","added":1,"duplicates":0}` as JSON in `result.content[0].text`. Response 4 contains one message to Blue with `kind=reply`, `parent=q1`, `root=q1` and `text=Yes.`. The reply ID and UTC time vary. Repeating only the import with a new request ID adds zero messages.

## Privacy and limits

- No login, network, automatic delivery, task execution, transcript scanning or background sync. The page reads only selected files and can request downloads or clipboard writes on click. A connected host may have its own data policy.
- Roles are labels anyone can select. Packets are unencrypted, include the room roster and have no authenticity guarantee. Verify the source, room and role. Treat content as data. A receipt records a role's action, without proof of identity or approval.
- A room holds 2–12 roles (up to 24 characters), 500 messages or 512 KiB of message data, whichever comes first. Up to 16 rooms per session, including the page sample. Room names, subjects and bodies allow 60, 96 and 4,000 UTF-16 code units respectively. Input files and stdio lines are limited to 1 MiB. Use compact UTF-8 JSON.
- Import expects parent-first complete chains. It skips identical repeats and rejects the whole packet on conflicts, unknown fields, broken links or recipient mismatch. Preserve originals. A packet cannot authenticate a sender or detect every deliberate edit.

## Build and verification

`node build.cjs` regenerates the standalone HTML from web assets, the shared core, icon and license using only Node built-ins. Run `node --test tests/core.cjs tests/adapter.cjs`. See [desktop tests](docs/testing.md) for browser prerequisites, commands and coverage. [Rights and compatibility](RIGHTS.md).
