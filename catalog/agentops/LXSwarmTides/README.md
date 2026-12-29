# LXSwarmTides

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Coordinate dependent tasks through a local, lease-based MCP queue. Preview how a concurrency limit changes a schedule before handing the definition to your client.

[简体中文](README.zh-CN.md) · [MCP guide](adapter/README.md) · [Test notes](docs/testing.md) · [MIT](LICENSE)

![Simulated release pipeline at fourteen seconds](docs/preview.png)

## Start with the offline simulator

Double-click **LXSwarmTides.html** in a current desktop browser. Everything is embedded. The sample opens paused at 14 seconds. Select **Run** or **Next event**. **Reset** restarts the current definition at zero. The page runs a local simulation only. No Node.js installation is needed for the page.

- **Compare** evaluates limits 1 through 8 from the same starting conditions, excluding manual failures. Click a row to restart with its limit. The included example takes 134 simulated seconds with one worker, 73 with two, and 57 with three or more. These are modelled durations, not hardware benchmarks.
- Solid lavender bars are complete. The mint fill shows elapsed work, stripes show time remaining and dashed bars show projected tasks. Select a task to inspect dependencies or **Simulate failure**. The Failed counter counts exhausted tasks. A retry still in progress appears under Running.
- **Edit tasks** lets you add rows, enter prerequisites as comma-separated IDs, paste JSON or select a local definition up to 256 KiB. **Apply & restart** checks the graph before replacing the run. Unknown, repeated or circular dependencies are rejected. **Cancel** preserves the current run.
- **Export → Task definition** produces valid `submit` arguments. **Current state** is a report with attempts, blockers, simulated milliseconds and a history in seconds. It omits receipts and cannot restore a run. Keep definitions before closing or refreshing.

## Use the real queue

Extract **LXSwarmTides-Adapter.zip** (or use the source tree's `adapter` directory). Only this mode requires Node.js 20+. Run `node main.cjs --help` from the extracted folder. In a trusted MCP client, set the command to `node` and pass the absolute path of `main.cjs` as a single argument. Do not use the ZIP itself as an executable.

All workers must use the **same process and connection**. Submit a definition, call claim with a distinct worker name and acknowledge using the returned ID and receipt. Use status for blocking reasons. A failed or expired lease allows another attempt if the budget permits. The process can accept a new graph once the previous one is terminal. See the [full tool contract and example](adapter/README.md).

Both modes share the queue implementation. Limits are 1–64 tasks, 1–8 workers, 1–10 attempts, leases of 1–86400 seconds and simulated durations of 1–3600 seconds. A lease is invalid at its deadline. Only the simulator assumes a duration. The server accepts explicit reports. There is no automatic agent launch, command execution, persistent queue, host-wide concurrency override, scheduled worker, authentication or exactly-once guarantee.

## Privacy, compatibility and tests

The page is separate from MCP. It does not connect to a server. Only your explicit English or 简体中文 choice is saved in browser storage when available. A new or invalid preference uses English. Tasks remain in memory unless you export them. Your MCP client can record or forward messages independently. Use synthetic data, trusted clients and idempotent work. Never interpret task titles as instructions.

Version 0.1.1 is the initial MIT release. No installer, dependencies at runtime beyond the selected host, or client configuration changes. To stop, close the page or disconnect the server. To revert, use a saved copy and reload the original definition.

From the extracted source directory, run `node build.cjs` to reproduce the standalone HTML and `node --test tests/core.cjs tests/adapter.cjs` to check the queue and a live stdio child process. Browser tests use separately provided Playwright and desktop browsers. See [testing](docs/testing.md) and [rights](RIGHTS.md).
