# LXStreamJacana 0.1.0

Turn WebSocket frame logs and gRPC exchanges into masked offline examples. Inspect both directions, join frame ranges across sessions and replay the timing without sending any traffic.

[简体中文](README.zh-CN.md) · [Local MCP adapter](adapter/README.md) · [Test record](docs/testing.md)

## Start here

1. Save **LXStreamJacana.html** and double-click it in an up-to-date desktop browser. No server, extension, account, installation or Node.js is needed for this file. English is the default. Use **简体中文** or **English** in the header to switch.
2. In the marked sample, choose a session. Click a row to inspect its redacted JSON. Upper circles in the timeline indicate outgoing frames, lower squares incoming frames. Time runs left to right in seconds. Stem length scales logarithmically with record size. The slider below moves by frame. Use **Play locally** for visual playback or the triangle with a count to jump to an anomaly.
3. Set **From** and **To** to 2 and 6, then **Add clip**. Choose another session and add another range. **Preview merge** plays the queue in insertion order. Remove a clip with its × button. Choose an original session to resume editing. Press **Alt+/** to find controls, Enter to focus a result and Escape to return.
4. **Export** downloads the complete masked set or just the merged clips. Each file can be reopened with **Import logs**. Inspect it before sharing. Reloading starts again with the sample, so export your work first.
5. For your own logs, select **Import logs** and choose a UTF-8 file or paste the two lines below. Click **Load sessions**. A successful import replaces the current sessions and clips. On failure correct the input or cancel to keep your previous work. Source files are never changed.

```jsonl
{"session":"bay","protocol":"WebSocket","ts":100,"direction":"send","payload":{"op":"watch"}}
{"session":"bay","ts":820,"direction":"recv","data":{"level":12},"metadata":{"unit":"m"}}
```

![Desktop session workspace](docs/preview.png)

## Data contract

Input can be one JSON record, a JSON array, JSONL, an object with a frames or records array, or a sessions array of objects with id and frames inside a JSON object. An envelope supplies defaults. Per-frame values override them. Object-valued headers, metadata and trailers also inherit distinct top-level entries. Use a separate log per import or combine sessions in one input.

| Field | Meaning |
| --- | --- |
| session | String or number, grouped as text. Alternatives include sessionId, streamId, callId and connectionId on records. Missing IDs form the default session. Use distinct, non-sensitive IDs. |
| direction | out, send, request, C2S or in, recv, response, S2C. Also accepts dir and flow. Unrecognized directions stay visible. |
| ts | Milliseconds or an ISO timestamp with a time zone. Also accepts timeMs, timestamp or time. A numeric deltaMs overrides the computed interval. |
| protocol, method, event, payload, data, metadata, headers, trailers, status, error | Optional log fields. Use already decoded data. Extra fields remain in each masked record. |

The portable JSON document has format **jacana/1** and ordered sessions, each with an id and a frames array. Every frame carries its masked record, source session, original one-based index, direction, timeMs, signed deltaMs, cut, waitMs, offsetMs and diagnostic flags. Frame order follows the input within each session. No sorting or inference of seconds from magnitude. Each cut starts immediately. Missing and negative intervals wait zero milliseconds, with the original gap or null retained. Offsets accumulate actual waits. A merged set has one session named reel. Original sessions stay available separately. Reimport rebuilds derived timing and flags.

Timing is illustrative. Playback follows the local clock, can coalesce simultaneous events and may skip intermediate highlights on a busy machine. Step through individual frames for precise inspection. Flags identify common error/status conventions, unknown flow, unavailable timing and reversed clocks. They cannot diagnose every application-specific fault.

## Privacy, permissions and limits

- The page only reads chosen files or pasted text and creates user-requested downloads. No connections, request execution, telemetry or client database access. Only an explicit language choice is saved in local browser storage when available.
- Masking runs before presentation and export. It covers common authentication keys, header pairs, bearer/basic credentials, typical query tokens and URL user information. The marker is [REDACTED]. A marker count is not a security guarantee. Inspect custom fields, identifiers, encoded data and free text for secrets and personal information. False positives are possible. Only use data you have permission to process.
- 2 MiB UTF-8 each for input and compact output, 5,000 frames, 200 sessions, 160 UTF-16 units per ID, 100 clips and bounded record nesting. Split a large file by session if wrapping exceeds the output limit. Quote large numeric identifiers to preserve precision. No packet capture, binary decoding, native third-party collection import or live requests.
- Optional **LXStreamJacana-Adapter.zip** requires Node.js 22+ and a trusted stdio MCP host. Unzip to its own folder and follow the [setup guide](adapter/README.md). The host may retain or transmit tool arguments. Use sanitized fixtures with a local host.
- **LXStreamJacana-Source.zip** contains the complete source, tests and generated HTML. SHA256SUMS.txt lists the three downloads. Keep a known-good copy and any exported JSON before upgrading. To roll back, reopen your previous HTML and restore your saved file.

## Build and test

From the extracted source directory run `node build.cjs` and `node --test tests/core.cjs tests/adapter.cjs`. The build and these tests only use Node built-ins. See [the browser checks](docs/testing.md) for desktop validation. The adapter supports the MCP 2025-11-25 stdio tools interface.

[MIT](LICENSE) · [Independent implementation and rights](RIGHTS.md)
