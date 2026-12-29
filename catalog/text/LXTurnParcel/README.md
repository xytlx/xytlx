# LXTurnParcel

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


[English](README.md) · [Simplified Chinese](README.zh-CN.md)

Turn a conversation into a handoff that another person or tool can use. Pick the turns that matter, remove private lines and add decisions and open items. Review the result before copying rich text or saving Markdown.

![English workspace showing a rooftop garden discussion and the resulting handoff](docs/preview.png)

## Open the app

1. Save [LXTurnParcel.html](LXTurnParcel.html) to a local folder. On GitHub, open the file and choose **Download raw file**. If you have the source ZIP, extract it first.
2. Double-click the HTML file. If it opens in an editor, use **Open with** and select a desktop browser such as Chrome or Edge. The file works offline without installation, a server or an account.
3. Try the editable example. The top bar switches between English and Simplified Chinese. English is the default. An explicit choice is remembered when the browser allows local storage.

## Prepare a handoff

- Choose **Paste text** or **Open files**. Select one or more UTF-8 `.txt`, `.md` or `.markdown` files. A batch becomes one draft in the order supplied by the picker. File names stay out of the output.
- Check individual turns. Use the pencil to change a speaker or edit the body. **Remove lines** deletes every line touched by the selection, or the current line if there is no selection. Cancel to discard that edit.
- **Hide speakers** removes the labels from the output. Review names and private details inside the text yourself.
- Edit the title on the page. Choose **Edit notes** to add decisions and open items. Blank notes are omitted.
- Check **Markdown** for the exact text, then choose **Export Markdown** to download `handoff.md`. **Copy rich text** supplies formatted HTML and a Markdown plain-text alternative. If copying is blocked, use the selected text and press Ctrl+C or Command+C.

For a quick test, paste the following lines.

```text
User: What do we still need for Saturday?
Assistant: Print the labels.
  - Check the date.
  - Leave room for notes.
```

## Scope and privacy

The app processes only the text you paste or files you choose. It never scans chat storage or sends content to a server. Only the language preference uses local storage. Refreshing or closing discards the draft. Keep the original files and export before replacing a draft. Downloads and the system clipboard may outlive the page.

Start each speaker at the left margin with a label such as `User:` or `Assistant:`. The parser also recognizes common Chinese labels, role headings and some bold and bracketed labels. Unmarked text stays in one turn. Ambiguous labels can be misread. Review the split before sharing.

The limit per import is 32 files, 512 KiB total and 1,000 turns. The rich view supports simple pipe tables, consecutive nested lists, fenced code, block quotes, bold and inline code. It is a Markdown subset. The destination editor controls pasted formatting. Markdown retains source markup, normalizes line endings and closes unfinished fences between sections. Review raw HTML and links before opening exports in another tool. The app renders them as inert text.

## Source and verification

Version 0.1.1. Run `node build.cjs` from the source directory to rebuild the single HTML file. No packages are needed to build. See [testing instructions](docs/testing.md), [release notes](docs/release.md), [rights and privacy](RIGHTS.md) and the [MIT license](LICENSE).
