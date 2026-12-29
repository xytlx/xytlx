# LXBranchCorm 0.1.1

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Plan several Git worktrees across drives and catch branch or directory conflicts before creating anything. Review exact arguments and export a per-task JSON plan offline. [简体中文](README.zh-CN.md)

![Worktree planner with a sample repository](docs/preview.png)

## Open the planner

1. Double-click **LXBranchCorm.html** in a desktop browser. It works offline without Node. The opening Atlas repository is fictional. Choose **简体中文** to switch languages at any time.
2. Select **New plan**. In a terminal in your repository run the following read-only commands separately. Paste each complete output in the matching field. Add known occupied directories, one absolute path per line, then select **Use inventory**.

```sh
git branch --format="%(refname:lstrip=2)"
git worktree list --porcelain
```

3. Name the task, choose a base and new branch or select **Reuse branch**. Set a root such as `F:/Reviews` and a single folder such as `Atlas QA`. Use **Add task** for another destination. **Edit inventory** refreshes your inputs while keeping the tasks.
4. Select any row to inspect errors, PowerShell, POSIX or the argument table. Fix conflicts, then choose **Export plan**. The JSON contains the inventory and tasks under `input` and all results under `plan`. Save before closing or reloading. Use **Load sample** to return to the example.

## CLI and MCP stdio

Use Node.js 20 or newer. Extract **LXBranchCorm-Adapter.zip** into its own folder. Open a terminal there. From a source checkout, enter `adapter/` first. No package installation is required.

Run the bundled sample in PowerShell 7

```powershell
node main.cjs --help
Get-Content -Raw -Encoding utf8 example.json | node main.cjs --plan
```

Or in a POSIX shell

```sh
node main.cjs --plan < example.json
```

Copy example.json to a new file, replace the inventory and tasks, then use your file instead. Pass the `input` object from a page export to reuse that plan. Use `--lang zh-CN` for Chinese messages. English is the default for each process. JSON keys and your content stay unchanged. CLI output is the plan itself. Exit codes are 0 for a clear plan, 2 for conflicts and 1 for invalid input or usage.

### Manual client setup

In a client supporting local MCP stdio, add a server with command `node` and the **absolute path to main.cjs** as a single argument. Use forward slashes on Windows, for example `D:/Tools/BranchCorm/main.cjs`. To change the server language, append two arguments, `--lang` and `zh-CN`. Save in the client, reconnect and look for `plan_worktrees`. The following layout is for clients using mcpServers. Replace the placeholder with your own path.

```json
{
  "mcpServers": {
    "branchcorm": {
      "command": "node",
      "args": ["/absolute/path/to/main.cjs"]
    }
  }
}
```

Running `node main.cjs` alone waits for protocol messages. From the source root use `node adapter/main.cjs`. The server handles one UTF-8 JSON-RPC message per line, negotiates MCP 2025-11-25 and supports ping. Here is a complete exchange to send, one line at a time.

```jsonl
{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"sample","version":"1"}}}
{"jsonrpc":"2.0","method":"notifications/initialized"}
{"jsonrpc":"2.0","id":2,"method":"tools/list"}
{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"plan_worktrees","arguments":{"branches":["main","dev"],"worktrees":"worktree /code/atlas\nHEAD 1111111111111111111111111111111111111111\nbranch refs/heads/main\n","tasks":[{"name":"Search","mode":"new","base":"dev","branch":"feat/search","root":"/mnt/SSD","folder":"Atlas QA"},{"name":"Review","mode":"reuse","branch":"dev","root":"/mnt/SSD","folder":"review"}]}}}
```

The notification has no response. Request 3 returns `isError: false` with `structuredContent.ready` equal to 2, `blocked` equal to 0 and these argument arrays in `rows`. The same plan appears in the text content.

```json
[["git","worktree","add","-b","feat/search","/mnt/SSD/Atlas QA","refs/heads/dev"],["git","worktree","add","/mnt/SSD/review","dev"]]
```

Changing the second branch to `main` blocks that row with code `busy`. Inspect the remaining plan even when `isError` is true. Malformed input returns a tool error. Invalid protocol messages receive JSON-RPC errors.

## Scope and privacy

- Input is a snapshot of one repository. Supply local branch short names, the complete unmodified text from `git worktree list --porcelain` and optional `occupied` absolute paths. Include all reserved locations. Refresh stale inventories. Detached, bare, locked and prunable records reserve their paths. An unborn HEAD, C-quoted or malformed records, or ambiguous branch lists can stop the entire plan.
- Each task needs a short name, `root` (absolute drive path or POSIX path), one `folder`, `branch` and `mode`. Use `new` with the exact local `base` or `reuse` without a base. Branch conflicts include namespace prefixes and checked-out branches. Equal or nested destinations are blocked on both affected tasks. A blocked row has issues and no command.
- Conservative portable subset. Letters, combining marks, numbers, spaces, periods, underscores, hyphens, plus, equals, @ and straight apostrophes are supported subject to path and Git restrictions. No spaces in refs, relative or UNC paths, shell operators, traversal, revision expressions, remote bases or leading/trailing whitespace. Drive separators become forward slashes. Comparison normalizes Unicode and folds case even on case-sensitive volumes. Some valid names may be rejected.
- Limits per plan are 100 tasks, 2,000 branches, 1,000 worktrees, 1,000 occupied paths and 262,144 UTF-16 units of porcelain. Name, ref, root and folder limits are 100, 240, 1,024 and 255 units respectively. Components are limited to 255 UTF-8 bytes. Adapter input is limited to 1 MiB per CLI request or protocol line.
- Review every argument in the intended repository and shell. PowerShell and POSIX quoting do not translate drive paths between operating systems. Check the actual disk, symlinks, mount aliases, permissions, available space, Git version and any ambiguous tags yourself. No command is executed, no worktree is moved and no client is configured.
- No network, telemetry, credential access, filesystem inspection or automatic report writes. The page saves only an explicit language choice when browser storage permits it. Copy and export are user actions. Plans contain paths and branch names. Keep them private and check your client's own data handling before passing any inventory to it.

## Source and verification

Extract **LXBranchCorm-Source.zip**. In its project folder run `node build.cjs` to rebuild the standalone HTML from local sources. Run `node --test tests/core.cjs tests/adapter.cjs`. See [test coverage](docs/testing.md) for browser prerequisites and platform limits. Compare each download against SHA256SUMS.txt. This initial release needs no migration. To uninstall, remove your copy and any optional client entry.

[MIT license](LICENSE) · [Compatibility and rights](RIGHTS.md)
