# LXToolNerine

A desktop workbench for reviewing local model requests before a read-only MCP tool runs. Compare JSON, fit a conversation into a token window or inspect a prompt template. Inspect exact arguments, decide on each call and check the model’s answer against the tool output.

[简体中文](README.zh-CN.md) · [Tests and benchmark](docs/testing.md) · [Rights](RIGHTS.md)

## Windows x64

1. Extract **LXToolNerine-Windows-x64.zip** completely. Double-click **LXToolNerine.cmd**. Keep the terminal open. If the browser does not open, use the private link printed there. Never share this link.
2. Use an installed, running [Ollama](https://ollama.com/) with a local model that supports tools. Refresh beside **Local model**. The sliders change the port from 11434. The package includes Node.js and three reviewed adapters. No models, model manager or API keys are included. No automatic downloads.
3. Click **LXOrderSorrel** and approve **Start service**. Choose **Examples → Compare JSON**. Read A and B, then press **Run task** or Ctrl/Command+Enter. Check the direction, values and tool before choosing **Approve once**. Check the three changed settings under **Result**. The model may make mistakes.
4. Try **LXBudgetTansy** with **Pack conversation** or **LXPromptAcanthus** with **Find placeholders**. You can connect all three to let the model choose. Click a connected service to disconnect. Press **Stop** to abandon a run and Ctrl+C in the terminal to quit.

## Your own tasks

Use one to four text inputs. Paste or use the open-file icon for UTF-8. Empty inputs are ignored. Name the input letters in the task, for example “Compare JSON from B to A.” The model receives your task, available input IDs and reviewed function descriptions. It supplies the input IDs. The host expands them without asking the model to retype your data. Check the full resolved arguments before approving.

| Service | Input | Tool |
| --- | --- | --- |
| LXOrderSorrel | Two JSON texts. Object key order is ignored. Array order matters. | `ordersorrel_compare` |
| LXBudgetTansy | A plan with a positive integer `window`, optional `reserve` and `messages`. Optional `fixedSystems` and `requiredTurns` use one-based IDs. | `budget_tansy_pack` |
| LXPromptAcanthus | One text template with fields like `{{title}}`. | `lxpromptacanthus_inspect` |

Plans support leading system messages and user-led turns with assistant replies. Each message has `role`, text `content` and optional whole `tokens` including overhead. Missing counts are estimates. The example uses illustrative counts. To pack an actual long conversation, replace its messages and counts. Tool exchanges, attachments and render operations are outside this profile.

**Max calls** defaults to one and allows up to four sequential decisions. Parallel proposals, invalid bindings and repeated resolved requests stop the run. Use **Retry step** for temporary errors. After a service exits, reconnect before retrying. Failed tool calls need fresh approval. Retrying final inference reuses existing results. A stopped operation may already have run. Stopping cannot undo it. Open **Arguments** or expand **Raw JSON** to verify evidence. The session keeps up to 16 runs in the tab. Start a new task before switching away from unsaved edits.

## Local boundary

The host listens only on 127.0.0.1. It accepts an exact origin and a private session token. Use a trusted computer, browser and Ollama service. Cloud-tagged and advertised remote models are blocked. A local proxy can still relay requests. For sensitive material, disable Ollama cloud features using [local-only mode](https://docs.ollama.com/faq), verify your configuration and disconnect external networking. The host does not configure other programs or provide a sandbox.

Only the task and later a compact tool result go into model messages alongside control information. Results can contain source values. The selected service receives resolved arguments. The host writes no task log. Temporary adapter copies contain reviewed program files only. The browser stores the explicit language preference locally and the session secret in tab storage when available. English is the default. Switching languages leaves data and existing responses unchanged. Reloading can lose edits and history. Use one tab per session. Quit the host to clear its memory.

Input JSON is limited to 768 KiB combined after serialization. The task limit is 3,000 UTF-16 units. Other limits include 32,000 units per template, 262,144 per JSON side and 2,000 messages per plan. Results over 512 KiB or model summaries over 6,000 UTF-8 bytes stop the run. Server requests time out after 12 seconds and inference after 120 seconds. Split a large task if necessary.

## Run from source

Use Node.js 22 or newer. No package installation. Run `node server.mjs` or `node server.mjs --no-open`. The Windows launcher also works with Node on PATH. On macOS use the terminal command or `sh LXToolNerine.command`. Specify `--lang=zh-CN` for terminal startup messages or `--lang=en` for English. Switch the workspace language in its header. Use `LX_PORT` to override 47861 and `LX_OLLAMA` for a loopback URL such as `http://127.0.0.1:11434`.

The source ZIP excludes the runtime and adapters. Obtain the reviewed 0.1.0 adapter directories from the Windows archive or the [v1.6.0 catalog release](https://github.com/xytlx/xytlx/releases/tag/v1.6.0). Place each under `adapters/<service>/main.cjs` with its neighboring files or browse to the extracted file. Byte changes, including line endings, fail verification. Retain the previous directory to roll back. No data migration required.

MIT © 2026 xytlx. [Release notes](docs/release.md).
