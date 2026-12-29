# LXSampleBunting 0.1.0

Check whether a client can complete a text sampling exchange, distinguish an ID mismatch from a refusal, and reproduce failures offline. [简体中文](README.zh-CN.md)

![The offline editor and exchange inspector](docs/preview.png)

## Try it in a desktop browser

1. Open **LXSampleBunting.html** directly in Chrome or Edge. No installation or local server is needed. Select **Run simulation** to use the example.
2. Edit one or more messages. Clear **Mock reply** for an exact echo of the last message, or enter your own test reply. Use **Client behavior** to try refusal, missing capability, timeout, cancellation or a mismatched ID.
3. Select completed steps or **Request JSON** and **Response JSON** to inspect the frames. A cancellation has its own tab label. **Export JSON** saves the current trace as `sampling-trace.json` through your browser. Export before editing again. Editing invalidates that trace.

**Alt+/** finds actions. Enter focuses the first match and Esc returns to the previous control. **Reset** asks before replacing a draft. The page starts in English. Switching to 简体中文 preserves the data. Only the explicit language choice is stored when local storage is available.

Simulation uses compressed playback time, a fixed or echoed reply and no model. A wrong ID is exposed immediately. The stdio server instead disregards unknown IDs until a matching response or timeout. The token limit is a request field. Mock replies are not tokenized.

## Run a real local exchange

Use Node.js 22 or later. Extract **LXSampleBunting-Adapter.zip**, then open a terminal in the extracted folder. From source, open the terminal in `adapter`. No package installation is required.

```sh
node mock-client.cjs
node mock-client.cjs --confirm --message "Check BL-042" --reply "BL-042 confirmed"
node mock-client.cjs --confirm --scenario refused
```

The first command runs a simulated tool call. The second explicitly approves one server-initiated request to the included offline mock. Check for `mode: live`, `status: matched` and equal request and response IDs in its JSON output. The third returns a refusal. No inference, provider account or billing integration is involved.

For your own consenting offline host, see [adapter setup and protocol](adapter/README.md). Register `node` with the absolute path to `main.cjs` as an argument. It waits for JSON-RPC on stdin. Live sampling requires an explicit launch flag, a sampling-capable client and confirmation on each tool call. The client must independently approve each request and result. A third-party host controls its own network use, storage and costs. Use the supplied mock when uncertain.

## Scope and privacy

- Text only, MCP 2025-11-25 over stdio. Newer protocol support is not assumed. See [SEP-2577](https://modelcontextprotocol.io/seps/2577-deprecate-roots-sampling-and-logging). No change is made to other clients or subscriptions.
- The HTML has no network access, telemetry or live connection. Closing the tab drops the draft. The adapter uses standard streams and has no persistent message log. The mock spawns only the included service.
- Exported traces, copied JSON, command history, terminal output and host logs can include your input and replies. Use synthetic data. Keep sensitive information out of test messages.
- To remove, close the tab, stop the client, remove its local configuration entry and delete the extracted files. Keep exports separately. This is the first release.

## Source and tests

Extract **LXSampleBunting-Source.zip** and open the versioned folder. Run `node build.cjs` to regenerate the standalone HTML. Run `node --test tests/core.cjs tests/adapter.cjs` for local tests. See [test evidence and desktop replay](docs/testing.md). File checksums are in **SHA256SUMS.txt**.

[MIT license](LICENSE) · [Rights](RIGHTS.md)
