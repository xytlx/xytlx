# LXPromptTiller 0.1.1

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Draft a prompt once, check its parameters against an ordered conversation, and use it either by copying the rendered text or by serving the same template pack to an MCP client.

[简体中文](README.zh-CN.md) · [Adapter guide](adapter/README.md) · [Test notes](docs/testing.md)

![A sample audio guide with editable inputs, three messages and the rendered text](docs/preview.png)

## Try it offline

1. Double-click **LXPromptTiller.html** in a modern desktop browser. No installation, server, account or network connection is needed. The page opens in English. Select English or 简体中文 to set a local preference.
2. Change **work** in the gallery sample. Read the highlighted substitutions on the right. Choose **Copy messages** for text with role labels, or **JSON** for the prompt result. If clipboard access is denied, copy the selected text with Ctrl+C or ⌘C.
3. Choose **Export pack** before closing. Open **Import** to load that JSON later. An invalid file leaves your work in place. Valid imports ask before replacing the whole workspace.

## Make a template

Use the pencil next to the title to repurpose the sample, or **New template** to add another one. Switch using the title menu. The exported pack includes **all** templates, including the sample if it is still there. To remove it, select it and choose its pencil, then Delete. The last template can be edited in place.

Add parameters, including a short description and whether a value is required. Click inside a message and choose **Insert parameter**, or type `{{work}}`. Renaming a parameter updates its placeholders. Use the role menu and arrows to change the order of user and assistant turns. Only text is supported.

Names are case-sensitive and match `[A-Za-z_][A-Za-z0-9_-]{0,63}`. Titles and prose can use Unicode. Single braces are ordinary text. Double braces are reserved for placeholders. Reusing one placeholder is allowed. Duplicate definitions, unknown names, invalid placeholders and blank messages prevent a valid export. Required values must contain non-whitespace text for a preview or call. An omitted optional argument becomes an empty string.

## Connect a client

Unzip **LXPromptTiller-Adapter.zip** if you need a local MCP server. Use Node.js 20+ and pass the script and the exported file as separate arguments. For example, in the adapter directory with the export beside it, run `node main.cjs LXPromptTiller.json`. The process waits for a client on standard input. Use absolute paths in a host configuration.

A compatible host needs stdio and both `prompts/list` and `prompts/get`. Its own UI determines how prompts appear. LXPromptTiller cannot add a slash command or a picker to a host. See the [protocol and manual setup](adapter/README.md). If the host only supports tools, copy the preview instead.

## Data and limits

- **Templates** contain names, descriptions, required flags, roles and message bodies. **Trial values** stay in memory and are excluded from export. Copying a rendered result includes those values. Content typed directly into a message or description is part of the export.
- The only browser preference written is an explicit language choice. Storage failures affect persistence only. There is no draft storage, chat archive, snippet indexing, model call or telemetry. Review imported text and any host's data policy before passing prompts to it.
- The page reads one chosen file at a time and requests a download on export. The adapter reads just the selected local pack at startup. Neither evaluates expressions, follows links in templates, reads paths mentioned in messages or configures a client.
- Pack format `LXPromptTiller/1` uses UTF-8 JSON. Limit 1 MiB, 32 templates, 64 parameters and 64 messages per template. Limits in UTF-16 units are 100 for titles, 512 for template descriptions, 256 for argument descriptions, 32,768 per message and 262,144 for all rendered messages in a call. Keep a separate copy of important exports before editing.

## Build and test

The HTML is ready to use. To rebuild from this directory, run `node build.cjs`. The script embeds the local SVG, CSS, labels, app and shared adapter core. Run `node --test tests/core.cjs tests/adapter.cjs` using Node.js 20+. No package install is needed for these commands. Browser tests require separate local test tools. See [testing](docs/testing.md) for coverage and limitations.

[MIT license](LICENSE) · [Rights and compatibility](RIGHTS.md)
