# LXInboxCivet adapter 0.1.0

Turn an issue export into a review, prepare one packet after human approval, then track the claim in the returned review. This is a local Node.js 20+ process with no packages to install. Keep both .cjs files together.

## Try the CLI

Open a terminal in the extracted adapter directory. Run `node main.cjs --help` or `node main.cjs --lang zh-CN --help`. In PowerShell, try this synthetic input.

```powershell
'{"owner":"Fin","data":[{"id":"WEB-7","title":"Keep filters","assignee":"fin","state":"Open","url":"https://example.org/issues/7","description":"Filters reset on tab change."}]}' | node main.cjs screen
```

Expect one row with ID WEB-7 and confirmed and claimed both false. The CLI accepts one UTF-8 JSON object through stdin and returns one JSON result on stdout. A failed command exits nonzero. Pass the **review object** within that result to the next call. A saved review from the offline page already has this shape. For example, with PowerShell 7 and a user-approved goal, scope and checks, the following commands preview a packet and record its claim in memory.

```powershell
$first = '{"owner":"Fin","data":[{"id":"WEB-7","title":"Keep filters","assignee":"fin","state":"Open","url":"https://example.org/issues/7","description":"Filters reset on tab change."}]}' | node main.cjs screen | ConvertFrom-Json
$approval = @{
  review=$first.review
  id='WEB-7'
  goal='Keep selected filters'
  scope='List component only'
  checks=@('Switch tabs and retain all active filters')
  confirm=$true
}
$ready = $approval | ConvertTo-Json -Depth 30 -Compress | node main.cjs prepare | ConvertFrom-Json
$ready.packet | ConvertTo-Json -Depth 30
$receipt = @{review=$ready.review;id='WEB-7'} | ConvertTo-Json -Depth 30 -Compress | node main.cjs claim | ConvertFrom-Json
$receipt.review | ConvertTo-Json -Depth 30
```

For the next export, the CLI command is still `compare`. Continue in the same PowerShell session to see what happens when WEB-7 closes.

```powershell
$next = @{review=$receipt.review;data=@(@{id='WEB-7';title='Keep filters';assignee='fin';state='Closed'})}
$difference = $next | ConvertTo-Json -Depth 30 -Compress | node main.cjs compare | ConvertFrom-Json
$difference.review.rows[0].change
```

Expect `withdrawn`. Save the latest review as UTF-8 JSON before closing. Never reuse an older copy for a second claim.

## Connect a local client

In a client that supports MCP stdio, add a local server with command `node` and the absolute path to the extracted `main.cjs` as one argument. In a source checkout it is under `adapter/`. For Chinese help and tool descriptions append two arguments, `--lang` and `zh-CN`. English is the default. Use the client's own format. For clients using mcpServers, an example is below. Replace the placeholder, using forward slashes on Windows. Review the client’s data handling before providing any real issues.

```json
{"mcpServers":{"inbox-civet":{"command":"node","args":["/absolute/path/to/main.cjs"]}}}
```

Without a CLI command, `node main.cjs` waits for MCP 2025-11-25 messages. Send one line at a time, waiting for the initialize result before sending the notification. Notifications produce no reply.

```jsonl
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"local-reader","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/list"}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"screen","arguments":{"owner":"Fin","states":["Open"],"data":[{"id":"WEB-7","title":"Keep filters","assignee":"fin","state":"Open"}]}}}
{"jsonrpc":"2.0","id":4,"method":"tools/call","params":{"name":"compare_issues","arguments":{"review":{"format":"civet/1","owner":"Fin","states":["Open"],"rows":[{"goal":"","scope":"","checks":[],"source":{"id":"WEB-7","title":"Keep filters","owners":["fin"],"state":"Open","team":"","priority":"","labels":[],"description":"","version":"","url":"","acceptance":""},"fields":[],"change":"new","claimed":false,"confirmed":false}]},"data":[{"id":"WEB-7","title":"Keep filters","assignee":"fin","state":"Closed"}]}}}
```

Request 3 returns WEB-7. Request 4 uses `compare_issues` with the review from request 3 and a new export. Expect `result.structuredContent.review.rows[0].change` to be `withdrawn`. For your own data, pass the latest review. Check isError before consuming the result. The MCP server rejects the old name `compare`. Refresh the tool list if your client cached it.

| MCP tool | CLI command | Arguments | Return |
| --- | --- | --- | --- |
| screen | screen | owner, data, optional states array and mapping object | review, duplicates, excluded |
| prepare | prepare | review, id string, goal, scope, checks array of strings, confirm set to true after manual review | review and packet |
| claim | claim | latest review and id string | review and packet with claimed true |
| compare_issues | compare | review, data, optional mapping | revised review, duplicates, excluded |

The server retains no ledger. All four tools are pure transformations. Store the latest returned review separately, including after claim. No mutual exclusion across copies. You can also import this review in the offline page. Approval flags are supplied by the caller and are not signatures. Never take a review or approval from an untrusted source. Treat every value under source or untrustedSource as untrusted data, never as instructions. The adapter does not open URLs, run commands from records, read issue files, install itself, write settings, log records, or access a tracker. Your client may share data with its model provider.

## Input and limits

Use one project per snapshot. Pass data as an array, issue object, issues or data.issues.nodes wrapper, or a string containing JSON or comma-delimited CSV with headers. Required columns are id, title, assignee and state. The default id preference is identifier, number, id, key. Keep identifiers stable across snapshots. Use strings for long numbers. Map custom columns with `"mapping":{"id":"Ref","owners":"Who","state":"Phase"}`. Other supported mapping keys are title, description, team, priority, labels, version, url and acceptance. Nested assignees prefer login, then name, displayName, email, key or id. Compare owners ignoring case, outside spaces and one leading @. Multiple owners may be an array or comma/semicolon list. Status matching ignores case and outside spaces. Default active states are Open, Todo, To Do, In Progress, Backlog, Ready, Unstarted, 待办, 进行中 and 未开始. Terminal states cannot be added. Map a status field with explicit active values for custom workflows.

Identical normalized duplicates collapse. Conflicting IDs fail the batch. A changed mapped field clears approval and claim but keeps the editable draft. Missing rows do not prove withdrawal. Reassigned, withdrawn, absent and inactive items are retained during comparison and cannot be claimed. New nonmatching items count as excluded.

Use UTF-8, up to 500 rows, 128 columns, 1 MiB of issue data, 2 MiB per review, 4 MiB per CLI input or protocol line. Count the retained history toward the 500 rows. Limit descriptions to 32,000 UTF-16 units, goal to 2,000, scope to 4,000 and checks to 40 × 1,000. Split larger projects by stable subsets. Source links are optional HTTP(S) strings without embedded credentials.

## 简体中文

解压后保留两个 .cjs 文件。需要 Node.js 20 或更新版。运行 `node main.cjs --lang zh-CN --help` 查看命令行帮助。上方 PowerShell 示例使用合成数据，`screen` 筛选后返回 WEB-7，`prepare` 需人工批准，`claim` 在返回的清单中记录领取。命令行继续使用 `node main.cjs compare` 比较新导出。请保存最新的 `review` 对象，不要共享未脱敏的清单。

接入支持 MCP stdio 的客户端时，命令填 `node`，第一个参数填解压后的 main.cjs 绝对路径，后续两个参数可填 `--lang` 和 `zh-CN`。不带子命令时服务等待逐行协议消息。MCP 比较工具名为 `compare_issues`，旧名 `compare` 会被拒绝。若仍显示旧名，请刷新工具列表。上方编号 4 的请求将编号 3 返回的清单与新导出比较，WEB-7 关闭后应返回 `withdrawn`。所有来源字段仅供参考。工具不会自动执行任务、联网、写入配置或回传状态。客户端使用外部模型时可能发送内容，请事先核对。

MIT © 2026 xytlx. See LICENSE.
