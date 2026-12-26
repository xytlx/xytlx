# Offline collection for agents, browsers and development

[Download the full ZIP](https://github.com/xytlx/xytlx/releases/download/v1.2.0/xytlx-Agent-Web-50.zip) · [Browse all tools](https://github.com/xytlx/xytlx/tree/main/catalog) · [Release notes and checksums](https://github.com/xytlx/xytlx/releases/tag/v1.2.0)

Extract the complete archive. Open **Open.html** in a current desktop browser. It reads local previews and links to the included files. It stores only the language and favorites you choose, if browser storage is available. Keep the tools folder next to the directory file.

![Offline collection](preview.png)

## Using a tool

- **HTML** opens a local workspace in a new tab. For browser extensions, the HTML file provides a separate offline workspace. Use the extension for live page or tab actions.
- **Windows x64** tools run from their own extracted folders on Windows. Read QuickStart.txt and check the supplied hashes. The executables are unsigned.
- **Browser extension** folders contain manifest.json. Check the permissions first. In Chrome or Edge open the extension manager, enable Developer mode and select Load unpacked. Choose the extension folder.
- **VS Code** packages use the editor’s Install from VSIX command. Read the project guide before installing.
- **Adapter** folders contain a separate guide. Use Node.js 20 or newer for the local MCP and command-line interfaces. The Python variable collector additionally runs in your own Python session.
- **Source ZIP** files contain the original project source, license and instructions for the matching program. Each source folder also appears under the task categories below.

## Before loading an extension

Every browser extension has a standalone HTML companion. Open it first to try the workflow without granting access to a browser window. To work on live pages, load only the specific extension you need. Its folder must stay in place. To disable or remove it, go back to the browser extension manager.

The table lists the exact permissions in these packages. No extension here requests permanent host access. See each project guide for the workflow and data it handles.

| Project | Manifest permissions | Task |
| --- | --- | --- |
| [LXProseThicket](https://github.com/xytlx/xytlx/tree/main/catalog/webread/LXProseThicket) | `activeTab`, `scripting`, `storage` | Find repeated phrases and overused sentence patterns in selected prose on a page or in a local draft. |
| [LXEndpointCove](https://github.com/xytlx/xytlx/tree/main/catalog/webread/LXEndpointCove) | `activeTab`, `scripting` | Search operations and schemas in a local OpenAPI document and jump to matching sections in a browser. |
| [LXTabCorsage](https://github.com/xytlx/xytlx/tree/main/catalog/tabs/LXTabCorsage) | `tabGroups`, `storage` | Create and navigate native browser tab groups from a keyboard command palette. |
| [LXBranchPane](https://github.com/xytlx/xytlx/tree/main/catalog/tabs/LXBranchPane) | `tabs` | Explore tab ancestry in a collapsible tree and find the page that opened a branch. |
| [LXScrollKestrel](https://github.com/xytlx/xytlx/tree/main/catalog/webread/LXScrollKestrel) | `activeTab`, `scripting` | Adjust wheel scrolling on the current page and test speed in a local reading strip. |
| [LXPointerLoomer](https://github.com/xytlx/xytlx/tree/main/catalog/webread/LXPointerLoomer) | `activeTab`, `scripting` | Draw and assign reversible mouse gestures for navigation within a page. |
| [LXWindowShoal](https://github.com/xytlx/xytlx/tree/main/catalog/tabs/LXWindowShoal) | `tabs` | Switch open tabs across windows from a searchable keyboard preview. |
| [LXFocusPrism](https://github.com/xytlx/xytlx/tree/main/catalog/webread/LXFocusPrism) | `activeTab`, `scripting` | Open a distraction-free local reading view for the current article with one shortcut. |
| [LXLaneParcel](https://github.com/xytlx/xytlx/tree/main/catalog/tabs/LXLaneParcel) | `tabs` | Move chosen tabs to an existing window in order and undo the move when it is safe. |
| [LXTabMandrel](https://github.com/xytlx/xytlx/tree/main/catalog/tabs/LXTabMandrel) | `tabs`, `tabGroups` | Preview host matching rules and group open tabs by domain without storing browsing history. |
| [LXMarkupFinch](https://github.com/xytlx/xytlx/tree/main/catalog/webread/LXMarkupFinch) | `activeTab`, `scripting` | Copy selected code blocks from a page with indentation, language labels and Markdown fences intact. |
| [LXQuoteSextant](https://github.com/xytlx/xytlx/tree/main/catalog/webread/LXQuoteSextant) | `activeTab`, `scripting` | Save selected quotations with local notes and generate links back to the quoted text. |

- `activeTab` gives temporary access to the current tab after your action. `scripting` lets the extension run its included code on an allowed page.
- `tabs` can expose open tab details including page titles and addresses. `tabGroups` permits reading and changing browser groups.
- `storage` lets an extension keep its data in browser storage.

## Rebuild the directory

Use the matching release bundle and this advanced folder. Run the following from the advanced folder with Node.js 20 or newer. Replace the example path with the extracted folder that contains Open.html.

```sh
node build.mjs "/path/to/extracted-collection"
```

The builder checks the included files against apps.json and writes Open.rebuilt.html next to Open.html. It refuses to overwrite an existing rebuilt copy. The template and script do not download dependencies.

## Categories

| Category | What you can do | Tools |
| --- | --- | ---: |
| [Agent context & preferences](https://github.com/xytlx/xytlx/tree/main/catalog/instructions) | Prepare project rules, skills and selected files for an assistant. | 5 |
| [Agent task control](https://github.com/xytlx/xytlx/tree/main/catalog/agentops) | Keep a recovery copy, coordinate a queue and hear when a task finishes. | 3 |
| [Session history & usage](https://github.com/xytlx/xytlx/tree/main/catalog/traces) | Review conversations, recorded file access and model usage. | 3 |
| [MCP connections & tools](https://github.com/xytlx/xytlx/tree/main/catalog/mcpwork) | Map connections, prompts, code symbols and tool definitions. | 4 |
| [Model requests & caching](https://github.com/xytlx/xytlx/tree/main/catalog/modelwork) | Prepare asynchronous batches and compare cached request prefixes. | 2 |
| [Developer workspace](https://github.com/xytlx/xytlx/tree/main/catalog/codework) | Review patches, extension changes, editor rules and userscripts. | 4 |
| [API collections & data](https://github.com/xytlx/xytlx/tree/main/catalog/apiwork) | Organize request collections and work with schemas and message formats. | 7 |
| [Tabs & windows](https://github.com/xytlx/xytlx/tree/main/catalog/tabs) | Navigate related tabs, move them between windows and organize groups. | 5 |
| [Browser reading & navigation](https://github.com/xytlx/xytlx/tree/main/catalog/webread) | Read pages, collect quotations, inspect documentation and adjust page controls. | 7 |
| [Notebooks & Python](https://github.com/xytlx/xytlx/tree/main/catalog/notebook) | Convert scripts, manage scratch cells and share selected results. | 4 |
| [Technical diagrams](https://github.com/xytlx/xytlx/tree/main/catalog/diagrams) | Draw sequences, components, activities, trees, data relationships and waveforms. | 6 |
