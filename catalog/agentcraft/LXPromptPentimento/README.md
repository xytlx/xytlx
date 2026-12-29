# LXPromptPentimento · 0.1.1

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Keep a history of a prompt, compare two answers to each shared input and restore a preferred revision without losing later work. This is a local, single-reviewer notebook. [简体中文](README.zh-CN.md)

![English workspace showing two prompts and their paired test answers](docs/preview.png)

## Start with one file

1. Save **LXPromptPentimento.html** and double-click it in a current desktop browser. The entire app runs from that file. There is no installation, server or model key.
2. The **Sample** notebook is fictional. Try **Blind review**, add a reason and choose A, B or Tie. The version labels appear after your decision. Open **Results** for coverage and wins.
3. For your own work, use **New notebook**, name the first revision and paste a prompt. Select **New revision** to vary it. Click a revision on the left to make it the candidate. You can also choose any two versions above the columns.
4. Use **Add case** for one shared input. Paste the corresponding answers separately under each version. **Compare wording** marks removals and additions. **Blind review** uses complete pairs only. Choosing a new answer for an existing slot asks for confirmation and clears affected votes.
5. In **Version details**, use **Keep & publish locally** to freeze and label one prompt. This only changes a local marker. **Restore as new draft** copies the original text after the latest revision without inheriting answers. **Export prompt (.txt)** downloads just the selected text.
6. **Export JSON before closing** and check that your browser saved the download. Use **Open JSON** to resume. Edits live in this tab until export. Keep separate backups. The sample label survives export and import.

Only an explicit English or Simplified Chinese preference is kept in browser storage. First use and invalid preferences default to English. When storage is blocked the language switch works for this tab. Switching preserves user text, including sample text, selections and work in progress.

## Optional CLI and MCP

Unzip **LXPromptPentimento-Adapter.zip** into a folder. Install no packages. Supply your own Node.js 20 or newer. In the extracted folder, try these PowerShell commands.

```powershell
node main.cjs --help
Get-Content -Raw -Encoding utf8 example.json | node main.cjs compare
```

In a POSIX shell, use `node main.cjs compare < example.json`. For the source version use `node adapter/main.cjs` from the project root. The CLI takes one argument object on standard input. Example for `create` is `{"title":"Labels","titleVersion":"First","prompt":"Name the object."}`. For `revise`, supply the returned `book` plus `parent`, `titleVersion` and `prompt`. Keep the new returned `book`. The offline page imports the inner book, without the wrapper.

In an MCP client that supports stdio, manually add a server with command `node` and the absolute path to the extracted `main.cjs` as its first argument. If the client uses this JSON layout, replace the placeholder below. Use forward slashes or escape backslashes. Add `"--lang","zh-CN"` after the path for Chinese descriptions and diagnostics. Restart the client and check that it lists ten tools.

```json
{
  "mcpServers": {
    "prompt-notebook": {
      "command": "node",
      "args": ["<absolute-path-to-extracted-main.cjs>"]
    }
  }
}
```

For a direct protocol check run `node main.cjs`. Send the following messages in order, one line per message. Wait for initialization to finish before sending the notification. The server writes JSON-RPC only. The notification receives no reply.

```json
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"local-check","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/list","params":{}}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"compare","arguments":{"book":{"format":1,"title":"Directions","kept":1,"revisions":[{"id":1,"parent":null,"source":null,"title":"First","prompt":"Explain.","frozen":true},{"id":2,"parent":1,"source":null,"title":"Short","prompt":"Explain briefly.","frozen":false}],"cases":[{"id":1,"input":"Where?","answers":[{"version":1,"text":"Turn left."},{"version":2,"text":"Left."}],"votes":[{"a":1,"b":2,"winner":2,"reason":"Shorter"}]}]},"a":1,"b":2}}}
```

The JSON inside response 3 at `result.content[0].text` includes `promptDiff`, per-case differences and `summary` equal to `{"total":1,"paired":1,"judged":1,"winsA":0,"winsB":1,"ties":0}`. The second version wins the only complete case. [Tool parameters and limits](adapter/README.md)

## Boundaries and privacy

- No HTTP calls, account access, model execution, automatic client configuration or reading from arbitrary file paths. The browser only opens your chosen file. The adapter reads stdin and writes stdout. Your own MCP client may transmit or retain inputs. Use appropriate data. Exported files are plain text.
- Manual assessment only. Blind review randomizes display order and conceals labels. An author can still recognize wording. It provides no formal anonymization. One decision per version pair per case, no multiple-rater aggregation. A tie counts as reviewed. Missing answers never count as wins.
- Compact UTF-8 book up to 1 MiB, input file or request up to 2 MiB. Maximum 128 revisions, 256 cases and 512 decisions per case. Names 120 characters, prompt/input/answer 32,768 each, reason 2,000. Very long differences use block highlighting. A client may impose smaller limits.
- Format 1 requires ordered consecutive IDs from 1, valid preceding parents and existing answers. Invalid imports leave the open book intact. For a backup rollback open an earlier JSON export. Keep the original before changing any files.

## Source and verification

Unzip **LXPromptPentimento-Source.zip** and open the versioned directory. `node build.cjs` rebuilds the standalone HTML using built-in modules. Run `node --test tests/core.cjs tests/adapter.cjs`. See [test evidence and browser commands](docs/testing.md). Windows desktop browsers were tested. macOS and third-party host integrations remain unverified.

Use **SHA256SUMS.txt** to compare the downloaded file with `Get-FileHash -Algorithm SHA256`. A matching digest checks bytes, not who distributed them. [MIT license](LICENSE) · [Rights](RIGHTS.md)
