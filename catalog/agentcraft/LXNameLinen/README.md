# LXNameLinen

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Review a prompt offline and replace repeated private details with consistent aliases before sharing a copy with an assistant.

[简体中文](README.zh-CN.md) · Version 0.1.1 · [MIT](LICENSE)

## Start with the page

Double-click **LXNameLinen.html** in a current desktop Edge or Chrome browser. The self-contained page works offline without Node or an account. The first draft is a labeled fictional example.

1. Choose **New draft**. Paste plain text or open a UTF-8 .txt file up to 200,000 bytes. Type names and private phrases one per line. The page trims outer spaces on each term.
2. Choose **Preview replacements**. Click a mark in either pane or use the arrows. **Keep this occurrence** reveals just that occurrence in the preview. Switch it back with **Mask this occurrence**. Use **Edit draft** to correct omissions.
3. Read the entire right pane, then choose **Copy masked text**. Keeping original details requires confirmation. With no replacements the button is disabled. If clipboard access is blocked, use Ctrl+C or ⌘+C in the selected preview field.
4. Leave this tab open. Paste the assistant's response into **Restore reply**, then choose **Restore in this tab**. Only exact aliases still in the preview expand. Check the result privately. No restored text is copied by the app.

![Fictional draft and paired placeholders](docs/preview.png)

The page only reads a file you explicitly choose. It requests clipboard writing on copy and never reads the clipboard. Your OS may keep clipboard history. Mappings live in page memory. A changed draft starts new aliases and clears the old reply. Reloading or closing loses the mapping. Only a manual English or 简体中文 selection is stored locally when possible. A new or invalid preference starts in English. If storage is blocked, switching still works for that page.

## CLI and MCP adapter

Use Node.js 20 or newer. No npm install is needed. Extract `LXNameLinen-Adapter.zip` and open a terminal in the folder containing `main.cjs`. In the source tree, enter `adapter` first.

**Command line.** Read UTF-8 on stdin. These PowerShell examples use fictional data. Avoid putting private data in shell history.

```powershell
node main.cjs --help
'Write to kai@example.test' | node main.cjs mask
'{"text":"Hi Kai, write to kai@example.test. Thanks, Kai.","terms":["Kai"]}' | node main.cjs mask --json
```

Plain mode writes only the transformed text. JSON mode accepts text and an optional array of exact terms. The counts are occurrences, so the two uses of Kai share one alias and count twice.

```json
{"text":"Hi [NAME_01], write to [EMAIL_01]. Thanks, [NAME_01].","counts":{"name":2,"email":1,"phone":0,"home":0}}
```

**Manual MCP setup.** Use a trusted local client that processes the draft *before* sending it to a model. Asking a remote assistant to call this tool after receiving the original is too late. A client or shell may log the input independently. Use the offline page for manual review.

1. Add a local stdio server named LXNameLinen in your client. Set the command to `node` or the full path to your Node executable.
2. Set the first argument to the absolute path of the extracted `main.cjs`. Optionally add two arguments, `--lang` and `zh-CN`, for Chinese descriptions. Omit the mask command. No account, working directory or server URL is needed.
3. Start it and find `mask_prompt`. From the source root the equivalent startup command is `node adapter/main.cjs`. To test independently, run `node main.cjs` in the adapter folder. It waits for one JSON message per line. Send the following lines in order, waiting for each request's response. The initialized notification has no response.

```jsonl
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"local-check","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/list"}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"mask_prompt","arguments":{"text":"Hi Kai, write to kai@example.test. Thanks, Kai.","terms":["Kai"]}}}
```

The final response's `result.structuredContent` matches the JSON example above. Its `content[0].text` carries the same serialized object. Protocol keys, placeholders and input content remain language independent. CLI and MCP use English by default and for invalid preferences, with an explicit language per launch and no settings file. No mapping, restoration or clipboard access is available through the adapter. Calls number aliases independently. Check types and limits after errors and retry in the same session. Remove the server entry to disconnect.

### Detection and limits

- Matches include typical ASCII email addresses, phone-like numbers with 7–15 digits, and home prefixes such as `/home/iris`, `/Users/iris` and Windows drive-letter user folders. Relative folders and filenames remain visible. Quote paths with spaces. Ambiguous boundaries, unusual formats, dates, identifiers and surrounding text may cause misses or false positives.
- Add names yourself. Exact, case-sensitive phrases may also match inside words. Intersecting spans are merged. Existing placeholder strings are skipped. Repeated identical matched strings reuse an alias. This is a review aid. It does not detect secrets or passwords, guarantee anonymity, recall previously shared text, or intercept hidden fields added by a service.
- Up to 50,000 UTF-16 units per draft or reply, 100 single-line terms of up to 120 units each, 12,000 raw matches, 1,000 merged occurrences and 200,000 units after reply restoration. Adapter input is limited to 512 KiB per line or CLI request. Split larger inputs. Avoid splitting a private value across drafts. No NUL characters.
- The tool does not fetch URLs, open paths mentioned in a draft, send text, log payloads or configure clients. Unmatched text passes through unchanged, even if no matches are found. Check it before sharing.

## Build and verify

`LXNameLinen-Source.zip` contains the source and tests. From its extracted project directory use the following commands. Building uses only Node built-ins and regenerates the standalone page. Only browser tests require separately available Playwright and installed browser channels. See [test evidence](docs/testing.md).

```text
node build.cjs
node --test tests/core.cjs
node --test tests/adapter.cjs
node tests/browser.cjs "LXNameLinen.html" msedge
node tests/browser.cjs "LXNameLinen.html" chrome
```

This is the first release. To roll back a later upgrade, keep and reopen this version's HTML or point your client at the earlier extracted adapter. Finish any open review before changing versions. [Rights and compatibility](RIGHTS.md).
