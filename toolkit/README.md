# Local workspaces, MCP servers and browser extensions

[Download the full ZIP](https://github.com/xytlx/xytlx/releases/download/v1.3.0/xytlx-Agent-Kit-50.zip) · [Browse all tools](https://github.com/xytlx/xytlx/tree/main/catalog) · [Release notes and checksums](https://github.com/xytlx/xytlx/releases/tag/v1.3.0)

Extract the complete archive. Open **Open.html** in a current desktop browser. It reads local previews and links to the included files. It stores only the language and favorites you choose, if browser storage is available. Keep the tools folder next to the directory file.

![Offline collection](preview.png)

## Using a tool

- **HTML** opens a local workspace in a new tab. For browser extensions, the HTML file provides a separate offline workspace. Use the extension for live page or tab actions.
- **Browser extension** folders contain manifest.json. Check the permissions first. In Chrome or Edge open the extension manager, enable Developer mode and select Load unpacked. Choose the extension folder.
- **MCP servers** require Node.js 20 or newer. For a local connection, choose `node` in your client and supply the full path to the extracted `adapter/main.cjs` as an argument. Use the individual guide to check file arguments and limits. Opening a workspace does not modify any client settings.
- **Source ZIP** files contain the original project source, license and instructions for the matching program. Each source folder also appears under the task categories below.

## Two servers with a catalog input

With the terminal in the relevant adapter folder, the following commands use synthetic examples. In your client, supply absolute paths to both files. Replace the sample only after reviewing which records a client may see. A server waits for messages over standard input. It does not print a welcome screen.

- **LXSkillParterre** runs `node main.cjs --catalog sample.json --role Reviewer`.
- **LXResourceCairnlet** runs `node main.cjs --catalog sample.json`. All entries in the supplied catalog can be read by a client.

## Before loading an extension

Every browser extension has a standalone HTML companion. Open it first to try the workflow without granting access to a browser window. To work on live pages, load only the specific extension you need. Its folder must stay in place. To disable or remove it, go back to the browser extension manager.

The table lists the exact permissions in these packages. No extension here requests permanent host access. See each project guide for the workflow and data it handles.

| Project | Manifest permissions | Task |
| --- | --- | --- |
| [LXPromptFurl](https://github.com/xytlx/xytlx/tree/main/catalog/browserwrite/LXPromptFurl) | `activeTab`, `scripting` | Review and revise a long prompt in a full editor before placing it in a selected web field. |
| [LXHoverFinchlet](https://github.com/xytlx/xytlx/tree/main/catalog/pageaccess/LXHoverFinchlet) | `activeTab`, `scripting`, `storage` | Use keyboard hints to inspect hover menus and tooltips without clicking a link. |
| [LXPaneCamarine](https://github.com/xytlx/xytlx/tree/main/catalog/browserdesk/LXPaneCamarine) | `activeTab`, `storage` | Read a page beside a selected link in two arranged browser windows and restore the first window afterward. |
| [LXStashMural](https://github.com/xytlx/xytlx/tree/main/catalog/browserdesk/LXStashMural) | `tabs`, `tabGroups` | Export selected browser tab groups and restore their order, labels and colors in a separate window. |
| [LXAltBracken](https://github.com/xytlx/xytlx/tree/main/catalog/pageaccess/LXAltBracken) | `activeTab`, `scripting`, `storage` | Reveal image descriptions and temporarily filter feed entries with missing alternative text. |
| [LXClipReedlet](https://github.com/xytlx/xytlx/tree/main/catalog/browserwrite/LXClipReedlet) | `activeTab`, `scripting`, `storage` | Save the main article from a page as clean Markdown with a source note and editable preview. |
| [LXFloatNutmeg](https://github.com/xytlx/xytlx/tree/main/catalog/pageaccess/LXFloatNutmeg) | `activeTab`, `scripting`, `storage` | Pick a video on the active page and switch it into or out of picture-in-picture mode. |
| [LXMediaCicada](https://github.com/xytlx/xytlx/tree/main/catalog/pageaccess/LXMediaCicada) | `activeTab`, `scripting`, `storage` | Attach a local WebVTT or SRT file to a playing web video and adjust subtitle timing privately. |
| [LXTransferOriole](https://github.com/xytlx/xytlx/tree/main/catalog/browserdesk/LXTransferOriole) | `downloads` | See active downloads on a compact shelf and review their progress without opening a new tab. |
| [LXSpotVetch](https://github.com/xytlx/xytlx/tree/main/catalog/pageaccess/LXSpotVetch) | `activeTab`, `scripting`, `storage` | Keep your reading position when a feed inserts new entries above the current one. |
| [LXColorChanter](https://github.com/xytlx/xytlx/tree/main/catalog/pageaccess/LXColorChanter) | `activeTab`, `scripting`, `storage` | Highlight code in posts and switch language, line numbers and type size without changing the original text. |
| [LXKeyDamson](https://github.com/xytlx/xytlx/tree/main/catalog/browserwrite/LXKeyDamson) | `activeTab`, `scripting`, `storage` | Guard a chosen web composer against accidental Enter submissions while typing with an input method. |
| [LXTableCatkin](https://github.com/xytlx/xytlx/tree/main/catalog/browserwrite/LXTableCatkin) | `activeTab`, `scripting` | Pick cells from a web table and copy just the values or export a range with its headers. |
| [LXHintCorolla](https://github.com/xytlx/xytlx/tree/main/catalog/pageaccess/LXHintCorolla) | `activeTab`, `scripting`, `storage` | Move between posts by keyboard, keep your place and return to the starting item. |
| [LXChannelOriel](https://github.com/xytlx/xytlx/tree/main/catalog/pageaccess/LXChannelOriel) | `activeTab`, `scripting`, `storage` | Filter a feed by its declared post languages and keep unlabelled posts visible for review. |
| [LXSoundBunting](https://github.com/xytlx/xytlx/tree/main/catalog/browserdesk/LXSoundBunting) | None | Find which tabs are making sound and mute or restore a selection without recording audio. |
| [LXShadeBirch](https://github.com/xytlx/xytlx/tree/main/catalog/pageaccess/LXShadeBirch) | `activeTab`, `scripting`, `storage` | Collapse large link previews into compact references and reveal individual cards on demand. |
| [LXReadShoal](https://github.com/xytlx/xytlx/tree/main/catalog/pageaccess/LXReadShoal) | `activeTab`, `scripting` | Listen to selected web text with a local speech voice and follow it sentence by sentence. |
| [LXCardTamarin](https://github.com/xytlx/xytlx/tree/main/catalog/browserwrite/LXCardTamarin) | `activeTab`, `scripting` | Use a JPEG description as an editable draft for a web image description field. |
| [LXTabSamara](https://github.com/xytlx/xytlx/tree/main/catalog/browserdesk/LXTabSamara) | `activeTab`, `scripting` | Stage a set of links and load the next one only when you are ready to read it. |
| [LXColumnIlex](https://github.com/xytlx/xytlx/tree/main/catalog/browserwrite/LXColumnIlex) | `activeTab`, `scripting`, `storage` | Copy a rectangular slice from fixed-width text on a web page without retyping the columns. |
| [LXCaptionIngot](https://github.com/xytlx/xytlx/tree/main/catalog/browserwrite/LXCaptionIngot) | `activeTab`, `scripting` | Name pasted images consistently and prepare matching Markdown links for a web note. |

- `activeTab` gives temporary access to the current tab after your action. `scripting` lets the extension run its included code on an allowed page.
- `tabs` can expose open tab details including page titles and addresses. `tabGroups` permits reading and changing browser groups.
- `storage` keeps extension settings or local data in the browser.
- LXSoundBunting requests no named manifest permission. It uses the browser tab API to find audible tabs and change their mute state on request.
- `downloads` can reveal download history and file details. Review the download panel guide before enabling that extension.

## Rebuild the directory

Use the matching release bundle and this toolkit folder. Run the following from the toolkit folder with Node.js 20 or newer. Replace the example path with the extracted folder that contains Open.html.

```sh
node build.mjs "/path/to/extracted-collection"
```

The builder checks the included files against apps.json and writes Open.rebuilt.html next to Open.html. It refuses to overwrite an existing rebuilt copy. The template and script do not download dependencies.

## Categories

| Category | What you can do | Tools |
| --- | --- | ---: |
| [Assistant setup & decisions](https://github.com/xytlx/xytlx/tree/main/catalog/agentprefs) | Edit settings, assign role-specific skills and collect decisions for approval. | 6 |
| [Dialogue & memory](https://github.com/xytlx/xytlx/tree/main/catalog/memorylab) | Trace a summary to its source, explore a branch or compare dialogue timing. | 4 |
| [Models & retrieval](https://github.com/xytlx/xytlx/tree/main/catalog/modelassist) | Inspect model shards, rerank search results and reassemble streamed text. | 4 |
| [Local MCP tools](https://github.com/xytlx/xytlx/tree/main/catalog/mcplink) | Plan tool access, read local resources and coordinate handoffs. | 6 |
| [Coding assistants](https://github.com/xytlx/xytlx/tree/main/catalog/codeaids) | Review patches, trace configuration references and inspect diagnostics. | 7 |
| [Chart generation](https://github.com/xytlx/xytlx/tree/main/catalog/analysiswork) | Build a combined bar and line chart from a local table. | 1 |
| [Browser workspace](https://github.com/xytlx/xytlx/tree/main/catalog/browserdesk) | Arrange tabs, restore groups, track downloads and manage playback. | 5 |
| [Reading & playback](https://github.com/xytlx/xytlx/tree/main/catalog/pageaccess) | Read long threads, follow local subtitles and explore image descriptions. | 10 |
| [Capture & compose](https://github.com/xytlx/xytlx/tree/main/catalog/browserwrite) | Save an article, copy a table range or prepare a note from an image. | 7 |
