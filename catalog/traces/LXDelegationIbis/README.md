# LXDelegationIbis

Trace an assignment from the person who delegated it through nested tasks to the recorded returns. Inspect the exact input lines, flag broken links and export an audit even when parts of the history are missing.

[简体中文](README.zh-CN.md) · Version 0.1.0 · [MIT](LICENSE)

![Offline delegation audit with a four-level sample](docs/preview.png)

## Open and audit

1. Double-click **LXDelegationIbis.html** in a current desktop Chrome or Edge browser. The labeled sample runs locally. No web server, account, extension or installation is required. The top-right language button switches between English and Simplified Chinese.
2. Choose **Import JSONL**, select a UTF-8 text file you are authorized to inspect or paste events, then press **Run audit**. Try the seven lines below. They produce three task IDs, two recorded returns and one skipped line.
3. Select a branch or table row, then **View source lines** to inspect accepted records. **Flagged** filters tasks. **Skipped lines** lists line numbers and reasons only. Check the original locally to correct a line, then import again.
4. **Export report** previews the entire audit across all groups. Download searchable text or structured JSON. A filtered list does not narrow the export. Use **Alt+/** to find an action, Enter to focus it and Esc to return.

```jsonl
{"type":"root","id":"a","agent":"Kit","task":"Review the field guide."}
{"type":"delegate","id":"b","parent":"a","agent":"Jo","by":"Kit","task":"Check dates."}
{"type":"delegate","id":"c","parent":"b","agent":"Lee","by":"Jo","task":"Compare the two tables."}
{"type":"followup","id":"c","by":"Jo","message":"Include the appendix."}
{"type":"return","id":"c","result":"All dates match."}
{"type":"return","id":"b","result":"Verified against both tables."}
{"type":"return","id":"a","encrypted":true}
```

## Event contract

Supply normalized, flat JSON objects, one per physical line. A raw client history may require preparation outside this tool. Use distinct keys, exact case and strings for all identifiers and human text. Do not reuse an ID across independent runs. Blank lines are ignored but still count toward line numbers.

| type | Required identity | Recorded fields |
| --- | --- | --- |
| root | id, no parent | task, agent, by |
| delegate | id and normally parent | task, agent, by |
| followup | existing task id | message, by, agent |
| return | task id | result, agent |

IDs may contain up to 160 UTF-16 units, with no ASCII control characters. Use `parent` for a task ID, `by` for the delegator and `agent` for the assignee. A missing value stays unknown. Alternative fields include `task_id` or `child_id` for id, `parent_id` for parent, `delegator` for by, `message` for task or result and `evidence` for result. Conflicting aliases are skipped. Equivalent types include spawn, spawn_agent, followup_task, send_message, complete, completed and completion, using this same flat schema.

The engine matches exact IDs across the whole input. It keeps all follow-ups and returns in input order within each category. It never reconstructs text from a later result. It does not verify authorship, timestamps or success.

- A missing parent points to an undeclared ID. A delegate with no parent reference, a return alone or a follow-up alone is an orphan. Repeated assignments are retained without resolving their competing claims. Return evidence on a repeated ID applies to that ID only.
- Cyclic links are excluded from the display tree. Original parent IDs remain visible. Level 1 includes disconnected components. The diagram follows the selection and switches to nearby relatives for large groups. The list pages every 60 rows. JSON retains zero-based depth even if visual indentation is capped.
- Coverage counts IDs with any recorded return divided by all recognized IDs, including orphans. Missing result text is flagged separately. No return in this input does not prove a task failed.
- Input limits are 2 MiB, 10,000 physical lines and 64 KiB per line. Unknown, malformed, overlong and marked protected lines are excluded with reasons. Split larger inputs by independent groups.

## Privacy and permissions

Only explicitly supplied text or a chosen file is processed in memory. The app has no telemetry, client directory access, remote assets, account integration or decryption. Only a manually selected language is saved in browser storage when available. Closing or reloading discards the in-page audit. The input file is never modified.

Remove sensitive data before import. Mark protected records with `"encrypted":true`. The app skips a whole line for recognized protection markers, even when some fields are readable. It cannot identify arbitrary unmarked ciphertext or secrets. Raw view shows all fields on accepted lines. Exports include recognized readable fields. Review before sharing. A connected MCP host may retain or transmit inputs and results according to its own settings.

## Adapter and development

For MCP, extract **LXDelegationIbis-Adapter.zip**, keep the files together and follow the [stdio setup](adapter/README.md). Use Node.js 22+ with command `node` and the absolute path to `main.cjs` as one argument. Call `ibis_audit` with `jsonl` and optional `language`. The HTML works independently.

**LXDelegationIbis-Source.zip** contains the editable source and tests. Run `node build.cjs`, then `node --test tests/core.cjs tests/adapter.cjs`. See [test evidence](docs/testing.md) for browser checks. Neither runtime needs third-party packages. Compare file hashes with SHA256SUMS.txt after copying. To remove the app, delete its files and disconnect any MCP entry you added. Keep downloaded reports separately.
