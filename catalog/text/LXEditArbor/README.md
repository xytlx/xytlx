# LXEditArbor

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Review existing CriticMarkup edits in a local Markdown or text file. Compare the marked draft with a clean preview, decide one change at a time, and save a separate record of your decisions.

[Read in Simplified Chinese](README.zh-CN.md) · [Testing and rebuilding](docs/testing.md) · [Release notes](CHANGELOG.md)

![English review of a short story with seven suggestions, a clean preview and a change list](docs/preview.png)

## Open the app

1. Save **LXEditArbor.html** from the release assets or this repository. If you have **LXEditArbor-Source.zip**, extract it first and open the versioned folder.
2. Double-click the HTML file or use **Open with** and choose a desktop browser. No installer, account, server or network connection is required.
3. Try **Accept** on the first suggestion. The first sentence now begins with “By dusk”. Use **Undo** to restore the original. Choose **Open files** or **Paste text** to replace the example with your own draft.

The first launch is in English. Switch between English and Simplified Chinese in the top bar. Only the language preference is saved. Some browsers restrict preferences for local files. The built-in example has two translations. Your files and pasted text stay in their original language.

## Review and save

- Click a revision in the text or list. Choose **View full change** for long suggestions or to compare both outcomes. **Raw text** reveals the original delimiters. Scroll either column to move through both.
- **Accept** applies the proposed wording. **Reject** keeps the original. The app advances to the next pending change. Revisit a decision in the list or use undo and redo.
- Open several files together or add more later. Switch documents using the filename above the draft. Each has its own history.
- **Export** offers a JSON log at any time. Once every actionable change in the current document has a decision, save the clean copy. After every document is ready, **All files · ZIP** saves both outputs for every file, with suffixes for duplicate names.
- Check the browser's Downloads folder or save prompt. Keep the original. Closing a document or reloading the page clears the review. Logs contain excerpts of the original and cannot restore a session.

| Input | Accept | Reject |
| --- | --- | --- |
| `{++mist++}` | mist | Empty |
| `{--late--}` | Empty | late |
| `{~~red~>blue~~}` | blue | red |
| `{>>Check the date<<}` | Log only | Log only |
| `{==shore==}` | shore | shore |

Pending edits show the original wording. Comment and highlight decisions are distinguished in the log. Review logs use stable JSON keys, one-based source lines, the original marks, before and after text, decisions and preserved warnings.

### Keyboard

Use Tab and Enter to reach and activate controls. Alt + Up or Down navigates changes. Alt + A accepts and Alt + R rejects. Use Ctrl + Z to undo or Ctrl + Shift + Z to redo. On macOS use Command in place of Ctrl. Browser and system shortcuts can take precedence.

## Limits

- UTF-8 files with .md, .markdown, .mdown, .mkd, .txt or .text extensions. Up to 30 documents and 8 MiB total. Each document can contain up to 1 MiB, 10,000 lines and 2,000 revisions and warnings combined.
- The preview aligns source passages for comparison. Export keeps the exact line endings and byte order mark of imported text where those characters survive the decisions. Pasting can normalize line endings.
- Common backtick spans, fenced or indented code, and simple HTML code and pre blocks are protected. The scanner is conservative and does not implement the entire Markdown or HTML grammar. Nested, ambiguous and incomplete marks stay in the output with a warning. An unclosed delimiter may protect the rest of the file. Inspect **Preserved** before sharing.
- Only existing edits are supported. No live collaboration, creation of new revisions or rich text rendering. Tested on Windows desktop Edge and Chrome. macOS has not been tested.

The app reads selected files locally and makes no network requests. Your browser manages downloaded files. See [Rights and privacy](RIGHTS.md) and the [MIT license](LICENSE).
