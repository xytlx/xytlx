# LXChainTern 0.1.1

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Map stacked pull requests, check what can merge next and see which base branches would change after a merge. Compare closing the same PR and undo each step, entirely offline.

[简体中文](README.zh-CN.md) · [Adapter guide](adapter/README.md) · [Verification](docs/testing.md)

## Start with the desktop page

1. Download **LXChainTern.html** and double-click it in a current desktop browser. The file works alone. You do not need Node.js, an account or a network connection.
2. The seven PRs marked **Sample data** are synthetic. Select #184 and click **Simulate merge**. #185 and #186 now point to main. Only #185 has approval. **Switch to close** blocks both instead. Choose **Undo** to restore the original graph.
3. Choose **Edit PRs**. Use **New list** and **Add to JSON** for each entry, paste a JSON array or select **Open JSON**. Press **Apply plan**. Fix a reported error in the editor and try again. Applying a replacement asks before discarding your current work. Use **Restore current** to recover the active data in the editor.
4. Pick any station or row to see the PR details and blockers. **Export plan** saves a Markdown summary or a JSON plan. Open the JSON file in the editor to replay the simulation. Save before closing or refreshing the tab.

English is the initial language. Choose 简体中文 in the header to switch in place. Only this preference uses local storage. Invalid or unavailable storage falls back to English on the next open. Original titles, branch names and machine keys keep their language.

![Dependency map of the sample stack](docs/preview.png)

## Input

Use up to 1 MiB of UTF-8 JSON. This object works in all three interfaces. Omit steps to see the starting stack.

```json
{"prs":[{"repo":"orbit/relay","number":11,"head":"sync","base":"main","review":"approved"},{"repo":"orbit/relay","number":12,"head":"ui","base":"sync","review":"approved"}],"steps":[{"id":"orbit/relay#11","action":"merge"}]}
```

| Field | Meaning |
|---|---|
| prs | 1–100 records, also accepted as a bare array on the page and CLI |
| repo, number | owner/repository and a positive integer up to 2147483647, unique together |
| head, base | Source and target branch names, up to 128 characters each |
| title, headRepo | Optional title up to 240 characters and source repository for a fork |
| state, draft | open (default), closed or merged, with optional boolean draft |
| review | approved, changes_requested or pending (default) |
| dependsOn | Up to 16 same-repository numbers or qualified IDs such as team/app#17 |
| roots | Optional array of 1–24 trusted root names across all repositories. Replaces main, master, develop and trunk |
| steps | Optional ordered events with qualified id and action merge or close |

The page and CLI also understand a subset of GitHub exports. Use a list of PRs with number, head.ref, base.ref, base.repo.full_name, head.repo.full_name, state, draft and merged or merged_at. Alternatively supply repo, headRefName, baseRefName, isDraft and reviewDecision. Include a repository if your export lacks one. Provide headRepo for a deleted source repository. No review approval is inferred from an open state. Use the canonical table fields for MCP. Unknown export metadata is discarded. JSON plans contain normalized records and replayable steps, with derived details condensed for large files. Retain the original export separately.

## Reading a plan

- A solid track follows a unique head matching a non-root base in the same repository. Repository IDs are compared in lowercase and branch case matters. A dashed track adds an explicit dependency. Only branch links cause retargeting. A root takes priority over a matching head. Confirm root names, branch reuse and fork ownership yourself.
- The map keeps the input links while the branch labels show proposed targets. Merge order lists dependency layers, ordered by repository and PR number within each layer. It includes historical and blocked entries. Cycles and their descendants have no order number. Unmatched branches, ambiguous heads, missing IDs and cross-repository guesses need attention.
- `nodes[].prerequisites` includes inherited bases. `unmet` lists outstanding prerequisites. `next` lists approved open non-drafts with satisfied dependencies. `review` lists unblocked items awaiting review. `retargets` and `history` describe the consequences. Closing never supplies missing changes. To compare a different branch of the simulation, undo to the relevant step.
- These are conditional predictions. Verify the latest head, target, conflicts, protection rules, CI and review validity after any change. No native stack metadata, commits or checks are fetched. The program cannot merge, rebase, push, change a branch or send a message.

## CLI and MCP

**LXChainTern-Adapter.zip** adds a local command and an MCP stdio server. Extract the entire ZIP, install no packages, and open a terminal in the extracted folder with Node.js 20+ available. Run `node main.cjs --help`. In PowerShell try this command.

```powershell
'{"prs":[{"repo":"orbit/relay","number":11,"head":"sync","base":"main","review":"approved"},{"repo":"orbit/relay","number":12,"head":"ui","base":"sync","review":"approved"}],"steps":[{"id":"orbit/relay#11","action":"merge"}]}' | node main.cjs plan
```

Add `--markdown --lang zh-CN` after plan for a Chinese report. Machine fields stay stable. For an assistant, add a local stdio server in its settings, choose node as command, and enter the absolute path to main.cjs as the first argument. Replace the placeholder below. Some clients use different configuration keys.

```json
{"mcpServers":{"lxchaintern":{"command":"node","args":["<ABSOLUTE_PATH_TO_MAIN.CJS>"]}}}
```

Optionally append `--lang` and `zh-CN` as two further arguments. Reconnect and select `plan_stack`. The client normally performs initialization. To test manually run `node main.cjs` and send one line at a time. Wait for initialization before sending the notification.

```jsonl
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"local-check","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/list"}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"plan_stack","arguments":{"prs":[{"repo":"orbit/relay","number":11,"head":"sync","base":"main","review":"approved"},{"repo":"orbit/relay","number":12,"head":"ui","base":"sync","review":"approved"}],"steps":[{"id":"orbit/relay#11","action":"merge"}]}}}
```

The call returns `next=["orbit/relay#12"]` and a retarget from sync to main for #12. The response includes structuredContent and a JSON text block. Invalid tool data yields isError. The server supports MCP 2025-11-25 over stdio only. The adapter requires no token, changes no client settings, and has no file path arguments. Your client may forward prompts or results elsewhere. Inspect the input, exported material and client settings before sharing.

## Source and checks

**LXChainTern-Source.zip** contains this project. In the extracted root run `node build.cjs` to reproduce LXChainTern.html and `node --test tests/core.cjs tests/adapter.cjs` to verify the core and adapter. See [testing](docs/testing.md) for desktop automation, platform coverage and limitations. Compare downloaded files against SHA256SUMS.txt. Keep older files separately for rollback. This is the initial version.

[MIT](LICENSE) · [Rights](RIGHTS.md)
