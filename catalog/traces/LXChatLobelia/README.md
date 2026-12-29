# LXChatLobelia

Turn selected chat messages into a printable interview or an editable Markdown file. Review exactly which turns will travel with your handout, rename speakers and fold long technical details before sharing.

[简体中文](README.zh-CN.md) · [MCP setup](adapter/README.md) · [Test notes](docs/testing.md)

![English workspace with the sample interview](docs/preview.png)

## Start offline

1. Double-click **LXChatLobelia.html** in a recent desktop browser with JavaScript enabled. No server, account, package installation or network is required. The first screen contains a fictional sample. Switch between English and 简体中文 at the top right.
2. Click **Import conversation**. Choose a UTF-8 file or paste text. Review the text, then click **Import**. Cancel keeps the current draft. A successful import replaces it.
3. In **Turns**, check the messages you want to keep. Search filters the list. While searching, the bulk buttons change matching turns only. Click a checked row to jump to it, or inspect an excluded row without adding it back.
4. In **Formatting**, enter the document title and the display names. Set the initial state of code and tool blocks. Expanding a section in the preview is temporary.
5. Select **Export** and choose **Printable HTML** or **Markdown**. Look in your browser’s downloads. The HTML opens by itself. For a PDF, use **Print** and choose the browser’s PDF destination if available. Check the print preview for expanded sections, page breaks and browser-added headers.

Press **Alt + /** to search for an action. Press Enter to focus the matching control or Esc to return. The question-mark button opens the input guide.

## Accepted input

Paste speaker-prefixed lines such as `Host: Hello` and `Guest: Good morning`. Text without a label is treated as a single message. Prefixes are heuristic. Use JSON for timestamps, colons in prose or complex speakers. Inputs starting with `[` or `{` must be valid JSON or JSONL.

```json
{
  "messages": [
    {"role": "user", "content": "Which reading was higher?"},
    {"role": "assistant", "model": "Example", "content": "Time | Peak\n--- | ---\n05:10 | 0.26\n05:40 | 0.78"},
    {"role": "tool", "content": "peak = 0.78"}
  ]
}
```

A bare array, a single message, or one message object per line also works. Supply `role` and `content` or `text`. Text arrays can contain strings or objects with a text field. Tool output objects and `tool_calls` arrays are displayed as data. Optional `model` or `model_name` is printed. Other metadata, binary attachments, branches and provider-specific databases are outside this format.

- Limit each import to 2 MiB, 2,000 messages and 25,000 content lines. Split larger transcripts. Use single-line role names up to 80 UTF-16 units and model labels up to 120.
- Code fences use at least three backticks or tildes. Simple pipe tables use 2–16 columns and a separator row with at least three dashes per cell. Inconsistent or complex tables can remain literal text.
- Exported HTML contains no script. Source HTML and image syntax remain text. Markdown uses escaped prose, code fences and disclosure elements. Reader support varies. Use a trusted viewer with remote loading and active plug-ins disabled.
- Folding leaves all text in the file. Deselect a turn to exclude it. Renaming a role does not remove personal information from the body, title, model labels or tool logs.

## Privacy and files

Only a language preference is stored locally after an explicit choice. English is the default when the preference is absent or invalid. With storage blocked, the language switch works for this session. Reloading discards the draft. The browser can read only files you choose through this interface. It handles downloads and printing. Source files are never rewritten by this tool. Check the destination if asked to overwrite a file.

Use the standalone HTML for manual work. For automation, extract **LXChatLobelia-Adapter.zip** and configure a local stdio client with Node.js 22+ and the absolute path of `main.cjs`. The tool `lxchatlobelia_export` accepts a source string and returns the document as text. Check client logging and network settings before supplying private text. See the [adapter instructions](adapter/README.md) for a complete request.

**LXChatLobelia-Source.zip** contains the source and tests. Run `node build.cjs` from its extracted project folder to rebuild the standalone file. Run `node --test tests/core.cjs tests/adapter.cjs` for built-in tests. Browser testing requires Playwright and local browsers, as described in the [test notes](docs/testing.md). Check downloaded files against `SHA256SUMS.txt`. To remove the tool, delete the copies you saved and remove any MCP entry you created.

[MIT](LICENSE) · [Rights and compatibility](RIGHTS.md) · Version 0.1.0
