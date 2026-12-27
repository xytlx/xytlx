# Local workspaces, MCP servers and browser extensions

[Download the full ZIP](https://github.com/xytlx/xytlx/releases/download/v1.4.0/xytlx-Agent-Fieldkit-50.zip) · [Browse all tools](https://github.com/xytlx/xytlx/tree/main/catalog) · [Release notes and checksums](https://github.com/xytlx/xytlx/releases/tag/v1.4.0)

Extract the complete archive. Open **Open.html** in a current desktop browser. It reads local previews and links to the included files. It remembers the language, favorites and recently opened tools on this device when browser storage is available. Keep the tools folder next to the directory file.

![Offline collection](preview.png)

## Using a tool

- **HTML** opens a local workspace in a new tab. For browser extensions, the HTML file provides a separate offline workspace. Use the extension for live page or tab actions.
- **Browser extension** folders contain manifest.json. Check the permissions first. In Chrome or Edge open the extension manager, enable Developer mode and select Load unpacked. In the library, select **Set up extension** and copy the folder path. Choose the folder that contains the manifest.
- **MCP servers** require Node.js 20 or newer. For a new installation, choose a supported LTS release such as 24. Choose **Connect MCP** in the library to see the command and arguments for the current folder. Use **Copy JSON** if your client accepts that format. Otherwise choose `node` and enter each listed argument separately. After moving the folder, copy the settings again. See the individual guide for file arguments and limits. Opening a workspace does not modify any client settings.
- **Source ZIP** files contain the original project source, license and instructions for the matching program. Each source folder also appears under the task categories below.

## A first local MCP connection

For example, extract LXToolGannet and open a terminal in the adapter folder. Run `node main.cjs --source sample.json search record` to check the sample. To connect it to a compatible client, use `node` as the command, followed by the absolute path to main.cjs, `--source` and the absolute path to sample.json as separate arguments. The server waits for messages over standard input.

For each connection, confirm what the client can see. Offline examples use fictional data. Content passed to an assistant may be shared with its provider. Keep confidential inputs local.

## Compatibility checks

All 30 servers implement MCP over standard input and output. The 50 operation names are distinct across this collection. We exercised every operation in English and Simplified Chinese with local test data on Windows using Node.js 22.24.0, 24.22.3 and 26.15.1. Separate runs with the official MCP Python SDK 1.30.0 and 2.4.1 on Node.js 24.22.3 negotiated protocol version 2025-11-25. Each run included the progress and form interactions. A client must support form elicitation to complete interactive requests.

The SDK and Node.js runtimes are separate from the downloads. No Python installation is needed to run these servers. Chrome and Edge tests used isolated profiles on Windows. We did not verify a physical Mac or a hosted assistant.

## Before loading an extension

Every browser extension has a standalone HTML companion. Open it first to try the workflow without granting access to a browser window. To work on live pages, load only the specific extension you need. Its folder must stay in place. To disable or remove it, go back to the browser extension manager.

The table lists the exact permissions in these packages. No extension here requests permanent host access. See each project guide for the workflow and data it handles.

| Project | Manifest permissions | Task |
| --- | --- | --- |
| [LXIdleCotinga](https://github.com/xytlx/xytlx/tree/main/catalog/browserdesk/LXIdleCotinga) | `tabs` | Review inactive tabs and discard selected background pages without closing the tabs. |
| [LXRemindAlder](https://github.com/xytlx/xytlx/tree/main/catalog/browserdesk/LXRemindAlder) | `storage`, `alarms`, `tabs` | Set local reminders for a page or a few tabs and revisit them from a due list. |
| [LXPinEgret](https://github.com/xytlx/xytlx/tree/main/catalog/browserdesk/LXPinEgret) | `storage`, `tabs`, `tabGroups` | Keep separate pinned shortcuts for each tab group and a shared row for every group. |
| [LXReadThyme](https://github.com/xytlx/xytlx/tree/main/catalog/pageaccess/LXReadThyme) | `activeTab`, `scripting` | Track which pages you have read and estimate the time left in a saved reading list. |
| [LXHeadingDunlin](https://github.com/xytlx/xytlx/tree/main/catalog/pageaccess/LXHeadingDunlin) | `activeTab`, `scripting`, `storage` | Navigate long pages with a searchable heading outline and copy a portable table of contents. |
| [LXPanelHeather](https://github.com/xytlx/xytlx/tree/main/catalog/pageaccess/LXPanelHeather) | `activeTab`, `scripting` | Use the keyboard to focus and scroll one of several panels on a page. |
| [LXWrapSandpiper](https://github.com/xytlx/xytlx/tree/main/catalog/pageaccess/LXWrapSandpiper) | `activeTab`, `scripting` | Wrap wide code blocks in place and restore the original page layout when you finish. |
| [LXSpaceBluebell](https://github.com/xytlx/xytlx/tree/main/catalog/browserdesk/LXSpaceBluebell) | `activeTab`, `scripting` | Isolate whitespace-only edits in web diffs and inspect the exact spaces behind a change. |
| [LXScriptKalmia](https://github.com/xytlx/xytlx/tree/main/catalog/browserwrite/LXScriptKalmia) | `activeTab`, `scripting` | Set text direction for a selected paragraph or comment while preserving the original characters. |
| [LXQuoteMalkoha](https://github.com/xytlx/xytlx/tree/main/catalog/browserwrite/LXQuoteMalkoha) | `activeTab`, `scripting`, `storage` | Pair selected comments with separate replies and copy a threaded response draft. |
| [LXDraftChicory](https://github.com/xytlx/xytlx/tree/main/catalog/browserwrite/LXDraftChicory) | `activeTab`, `scripting` | Preview a Markdown post and prepare a readable version for a plain text composer. |
| [LXFoldHickory](https://github.com/xytlx/xytlx/tree/main/catalog/pageaccess/LXFoldHickory) | `activeTab`, `scripting` | Fold long code samples or entire reply branches in place while keeping the rest of a discussion visible. |
| [LXMaskPlover](https://github.com/xytlx/xytlx/tree/main/catalog/pageaccess/LXMaskPlover) | `activeTab`, `scripting` | Cover marked spoilers and selected topics on a page until you choose to reveal them. |
| [LXSlidePeony](https://github.com/xytlx/xytlx/tree/main/catalog/browserdesk/LXSlidePeony) | `activeTab`, `scripting` | Sort visible video cards by date, duration or views and save a viewing order. |
| [LXStripQuince](https://github.com/xytlx/xytlx/tree/main/catalog/browserwrite/LXStripQuince) | `activeTab` | Review common tracking parameters before copying a cleaner share link. |
| [LXZoomFennel](https://github.com/xytlx/xytlx/tree/main/catalog/pageaccess/LXZoomFennel) | `activeTab`, `scripting`, `storage` | Inspect details of an image already visible on the page without stretching its aspect ratio. |
| [LXChordPansy](https://github.com/xytlx/xytlx/tree/main/catalog/browserwrite/LXChordPansy) | `activeTab`, `scripting` | Move, cut and restore text by word or line in an ordinary web text area using the keyboard. |
| [LXTempoAzalea](https://github.com/xytlx/xytlx/tree/main/catalog/pageaccess/LXTempoAzalea) | `activeTab`, `scripting` | Fine-tune the speed of one video or audio player and return to its original rate. |
| [LXTagFennelflower](https://github.com/xytlx/xytlx/tree/main/catalog/pageaccess/LXTagFennelflower) | `activeTab`, `scripting` | Explore hashtags and their co-occurrence in the posts currently visible on a page. |
| [LXDiscussVervain](https://github.com/xytlx/xytlx/tree/main/catalog/browserdesk/LXDiscussVervain) | `activeTab`, `scripting`, `storage` | Compare two snapshots of a discussion and jump to new or edited replies still visible on the page. |

- `activeTab` gives temporary access to the current tab after your action. `scripting` lets the extension run its included code on an allowed page.
- `tabs` can expose open tab details including page titles and addresses. `tabGroups` permits reading and changing browser groups.
- `storage` keeps extension settings or local data in the browser.
- `alarms` schedules browser reminders. A reminder may appear later if the device is asleep or the browser is closed.

Extra care for tab tools. Save unfinished work before discarding a tab. Check the URL for private information before saving a reminder or adding a group shortcut. A reopened page may reload with different content.

## Rebuild the directory

Use the matching release bundle and this fieldkit folder. Run the following from the fieldkit folder with Node.js 24 or another supported LTS version. Replace the example path with the extracted folder that contains Open.html.

```sh
node build.mjs "/path/to/extracted-collection"
```

The builder checks the included files against apps.json and writes Open.rebuilt.html next to Open.html. It refuses to overwrite an existing rebuilt copy. The template and script do not download dependencies.

## Categories

| Category | What you can do | Tools |
| --- | --- | ---: |
| [Prompts & evaluations](https://github.com/xytlx/xytlx/tree/main/catalog/agentcraft) | Apply a glossary, substitute private details and test prompts against saved examples. | 4 |
| [Agent task control](https://github.com/xytlx/xytlx/tree/main/catalog/agentops) | Manage task queues, plan model usage and turn issues into actionable work. | 6 |
| [Models & retrieval](https://github.com/xytlx/xytlx/tree/main/catalog/modelassist) | Inspect model files, estimate memory, check structured output and trace citations. | 3 |
| [Local MCP tools](https://github.com/xytlx/xytlx/tree/main/catalog/mcplink) | Find tools, test data formats and diagnose local MCP connections. | 9 |
| [Coding assistants](https://github.com/xytlx/xytlx/tree/main/catalog/codeaids) | Plan worktrees, compare revisions, resolve merge conflicts and review changes. | 7 |
| [Chart generation](https://github.com/xytlx/xytlx/tree/main/catalog/analysiswork) | Visualize tabular data and explore timing distributions and outliers. | 1 |
| [Browser workspace](https://github.com/xytlx/xytlx/tree/main/catalog/browserdesk) | Arrange tabs, control their lifecycle and keep up with page changes. | 6 |
| [Reading & playback](https://github.com/xytlx/xytlx/tree/main/catalog/pageaccess) | Navigate long pages, focus on code or images and control video playback. | 9 |
| [Capture & compose](https://github.com/xytlx/xytlx/tree/main/catalog/browserwrite) | Capture content, prepare replies, edit drafts and clean shared links. | 5 |
