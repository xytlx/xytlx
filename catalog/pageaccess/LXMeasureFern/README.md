# LXMeasureFern

Adjust a conversation column to fit your screen. Pick a column in a browser tab, or open a saved transcript in the offline reader. Drag either edge and read the actual width in CSS pixels while keeping long code lines and tables usable.

[简体中文](README.zh-CN.md) · [Testing](docs/testing.md) · [Rights](RIGHTS.md)

![Offline reader showing a conversation and the width ruler](docs/preview.png)

## Open a saved conversation

1. Double-click **LXMeasureFern.html**. No install, network, account or build step is needed. The garden walk is a fictional sample.
2. Choose **Open transcript**. Paste text or choose a UTF-8 TXT, MD or JSON file. For pasted JSON choose **JSON**. Select **Start reading**.
3. Drag an indigo handle, try **Wide**, or change one slider at a time. **Reset** returns to Balanced. **Export settings** downloads three numbers as JSON. Use **Load settings** to reuse them in the offline reader.

The reader keeps the current input and your draft in memory while the tab stays open. **Show sample** returns to the example. Reopen the input dialog to see your draft or use **Restore original input** to recover the last text you read. That action replaces the draft. Close or reload to clear the reader. Keep your original file.

Use **Alt + /** to find an action. Type a few letters, use the arrow keys and press Enter to focus the control. Escape returns to the previous focus. Use the arrow keys on a grip or a slider to adjust it. The moon button changes the reading theme for this session.

### Formats

Plain text works as one passage. Start messages with `User:`, `Assistant:`, `System:`, `用户：` or `助手：` on separate lines for speaker labels. Triple backticks mark code blocks. Simple pipe tables need a header and a dashed separator. Other Markdown and HTML stay as text. The preview formats text and normalizes line endings and paragraph spacing. It never writes back to an input file.

JSON accepts a list of messages or an object like this one.

```json
{"messages":[{"role":"Ava","content":"Meet at the gate?"},{"role":"Kai","content":"At seven."}]}
```

Use strings for both fields. Keep excerpts under 2,000,000 UTF-8 bytes, 2,000 messages and 30,000 lines. Shorten unusually dense tables or split very long transcripts if prompted. Proprietary archives and structured attachments need conversion to this simple format first.

## Adjust a live web page

1. Extract **LXMeasureFern-Extension.zip** to a folder you will keep. In desktop Chrome open `chrome://extensions`, or in Edge open `edge://extensions`. Enable **Developer mode**, click **Load unpacked**, then select the folder containing `manifest.json`. Managed browsers can disable this option.
2. On an ordinary HTTP or HTTPS conversation page, click **LXMeasureFern** in the extensions menu. Click inside a reply. If only one message changes, click **Select parent** until the outline encloses the conversation. **Pick column** lets you try again. In pick mode use Up or Down to highlight visible blocks, Enter to choose or Escape to cancel.
3. Adjust the sliders, presets or handles. Use the two-way arrow to move the panel to the other side. The minus button collapses the controls. Grips hide at flush screen edges. **Restore & close** removes the panel and undoes the layout changes. Reloading also clears them.
4. **Save for site** stores the current numbers for this origin. On a later visit, pick the column and click **Apply saved**. Nothing is applied automatically. **Forget** removes the saved layout. **Reset** selects Balanced and leaves the saved layout intact.

The two tools are independent. Both start in English and offer Simplified Chinese. A language choice is stored separately for each tool when storage works. Invalid preferences fall back to English. With storage blocked you can still switch language and adjust the current view.

## What the measurement means

Line length uses `ch`, the advance of the zero digit in the column font. It cannot promise an exact number of characters. Maximum width uses CSS pixels. Available space and the smaller of those limits determine the layout. A handle adjusts both limits. The readout measures the selected content box, rounded to the nearest pixel. Nested bubbles can be narrower. Line height is a multiplier. Code blocks and tables keep separate spacing and support horizontal overflow.

This is a desktop browser tool. It cannot modify native apps, browser settings, extension stores, embedded frames or closed shadow trees. The extension operates on a single regular top-level document. Highly customized or transformed layouts, nested limits and virtualized content can constrain the result. Choose another container or reselect after the site replaces its content. Select a smaller area if a block contains over 16,000 descendants.

## Permissions and privacy

- **activeTab** grants temporary access to the page you choose with the toolbar action.
- **scripting** runs the packaged picker and layout controls there. No persistent host permissions, remote code or background transcript collection.
- **storage** keeps the extension language and manually saved numeric settings keyed by the site's origin (scheme, host and port). This reveals which origins you chose to save. No transcript, selector, path or query string is stored. Use **Forget** on that site to remove its entry.

The offline reader stores only a language preference in browser local storage. Its settings file contains only `length`, `cap` and `spacing`. Neither tool sends data. The web page you visit still controls its own content and can observe changes to its layout. Use only material you are allowed to read.

## Source and verification

Version 0.1.0 uses native desktop browser features with no runtime packages. The source ZIP contains the standalone HTML, extension folder and tests. To rebuild from the source directory with Node.js 22 or newer, run `node build.cjs`. For unit tests run `node --test tests/core.cjs`. See [testing notes](docs/testing.md) for browser checks, tested versions and limits. Compare downloaded files with SHA256SUMS.txt when provided.

To remove the extension, restore the page, open the browser's extensions manager and choose Remove. A previous unpacked version can be loaded from its own folder. Keep your own input files and exported settings separately.

MIT · Copyright 2026 xytlx
