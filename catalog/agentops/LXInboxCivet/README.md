# LXInboxCivet

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Turn assigned issues into reviewable task packets with a goal, scope, acceptance checks and a source reference. Compare the next export before handing off work again.

[简体中文](README.zh-CN.md) · [Adapter guide](adapter/README.md) · [Testing](docs/testing.md)

![Sample inbox with an editable task packet](docs/preview.png)

## Start offline

1. Double-click **LXInboxCivet.html** in a recent desktop browser. No installation, account or server is needed. The first screen is a synthetic inbox. Select **简体中文** for Chinese. Only the explicit language choice is remembered, where available.
2. Try **Confirm packet → Claim packet → Download packet** on the first example. Select the second issue and open **Source & changes** to compare two revisions.
3. For your own work select **Import issues**. Choose an authorized UTF-8 CSV or JSON export, or paste one. Try the following data with assignee `Fin`.

```csv
ID,Title,Assignee,Status,Team,Priority,Labels,Description,Acceptance,URL
WEB-7,Keep filters,Fin,Open,Web,High,Navigation,Filters reset on tab change,Changing tabs keeps filters,https://example.org/issues/7
WEB-8,Edit footer,Bo,Open,Web,Low,Layout,Check spacing,Footer fits,
```

4. Select **Check fields**. Review the target assignee, allowed statuses and column mapping. Select **Open inbox**. Only WEB-7 qualifies. Use **Source & changes** for evidence. In **Task packet**, type your own goal, scope and checks. For example, limit the change to the list component. The optional source buttons copy suggestions into the draft for you to check.
5. Confirm each packet. Use **Edit draft** to revise it before claiming. For a manual handoff, claim, then download the packet JSON. For an assistant to claim, save the confirmed review first and pass it to the adapter. **Save review** downloads a separate ledger with all rows, sources, drafts and claim flags. Check that the download finished before closing.
6. Next time, import the trusted saved review first. Then import a new export, check **Compare with this inbox** and open it. Changing WEB-7's status to Closed will mark it withdrawn. Changing its owner to Bo will mark it reassigned. Missing rows remain separate. Source edits reset approval and claim, retaining the draft for a new review. The field names persist in the ledger. The previous text for side-by-side comparison is available during that comparison session.

## Input and privacy

- Use one project per review and stable IDs. Accepts Linear-style JSON, GitHub-style records and CSV. Requires ID, title, owner and state columns. Recognized state and owner aliases and exact limits are in the [adapter reference](adapter/README.md). Owner matching ignores surrounding spaces, case and one leading @. Supported active states are shown before import. Identical duplicates merge. Resolve conflicting revisions before importing.
- Each export may contain up to 500 rows and 1 MiB. The ledger including retained rows may contain up to 500 rows and 2 MiB. A missing link stays blank. A change to an unmapped field is invisible. If extra rows exceed limits, split snapshots into matching project subsets.
- No uploads, credentials, tracker permissions, link fetching, automatic sessions or repository actions. The offline page reads only selected or pasted data. Downloads contain sensitive source text. Treat source values as untrusted even in a confirmed packet. Confirmations are local decisions, with no authenticated identity, locking or protection against other copies. A client may send data to its model provider.
- This is the initial release (0.1.1). Retain the original export and your last good ledger to roll back. Close the page or stop the process to quit. No persistent background service is installed.

## Optional CLI and MCP

Extract **LXInboxCivet-Adapter.zip**. Node.js 20+ is required only for the adapter and development. In that folder run `node main.cjs --help`. From source run `node adapter/main.cjs --help`. For MCP, create a stdio server in your client with command `node` and the absolute path to main.cjs as the first argument. Replace the example path below.

```json
{"mcpServers":{"inbox-civet":{"command":"node","args":["/absolute/path/to/main.cjs"]}}}
```

The executable waits on stdin. Send one JSON object per line, waiting for initialization before the notification.

```jsonl
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"local-reader","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/list"}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"screen","arguments":{"owner":"Fin","states":["Open"],"data":[{"id":"WEB-7","title":"Keep filters","assignee":"fin","state":"Open"}]}}}
{"jsonrpc":"2.0","id":4,"method":"tools/call","params":{"name":"compare_issues","arguments":{"review":{"format":"civet/1","owner":"Fin","states":["Open"],"rows":[{"goal":"","scope":"","checks":[],"source":{"id":"WEB-7","title":"Keep filters","owners":["fin"],"state":"Open","team":"","priority":"","labels":[],"description":"","version":"","url":"","acceptance":""},"fields":[],"change":"new","claimed":false,"confirmed":false}]},"data":[{"id":"WEB-7","title":"Keep filters","assignee":"fin","state":"Closed"}]}}}
```

Request 2 lists exactly four MCP tools. Use `screen` to filter, `prepare` after human approval, `claim` to record a claim and `compare_issues` for a new export. Request 3 returns WEB-7. Request 4 reuses that review with a closed issue. Expect `result.structuredContent.review.rows[0].change` to be `withdrawn`. Keep the latest returned review.

For comparison over MCP, use `compare_issues` in `tools/call`. The CLI command remains `node main.cjs compare` in the extracted adapter directory. Both take `review`, `data` and an optional `mapping`. See the [CLI and MCP examples](adapter/README.md).

## Development

Run `node build.cjs` to regenerate the standalone HTML from web/, icon.svg, LICENSE and the shared adapter core. Run `node --test tests/core.cjs` and `node --test tests/adapter.cjs`. Browser tests need a separate Playwright installation and desktop browser. See [test notes](docs/testing.md).

[MIT](LICENSE) © 2026 xytlx · [Rights and compatibility](RIGHTS.md)
