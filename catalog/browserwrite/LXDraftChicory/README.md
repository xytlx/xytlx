# LXDraftChicory 0.1.1

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Turn a handwritten Markdown draft into readable plain-text posts. Compare the two versions, set a character limit, then copy a post or insert it into a text area you choose.

[简体中文](README.zh-CN.md) · [Testing](docs/testing.md) · [Rights](RIGHTS.md)

![A sample draft beside its reading preview and three post meters](docs/preview.png)

## Start with the offline file

1. Double-click **LXDraftChicory.html** in a current desktop Chrome or Edge browser. The first draft is a labeled example. Choose **New draft** and paste your Markdown.
2. Set **Post limit**, then select a numbered meter. Compare **Reading** with **Plain text**. Choose **Inline** to keep each address next to its label, or **At end** to collect unique addresses in a numbered list at the end of the entire draft.
3. **Copy post** takes the current plain text. If clipboard access fails, use Ctrl+C or ⌘C on the selected text. **Save all as .txt** exports all posts in UTF-8 with a line of three hyphens between them. **Try a text area** lets you practice inserting and undoing in a local example.

The offline file works by itself. It cannot touch another web page. No runtime, account, server or network connection is needed. Save the original Markdown separately. Drafts disappear on close or reload.

## Insert on a website

1. Extract **LXDraftChicory-Extension.zip** to a permanent folder. In `chrome://extensions` or `edge://extensions`, enable Developer mode, choose **Load unpacked**, and select the folder containing `manifest.json`. Your organization's browser policy may disable this option.
2. On a trusted HTTP(S) site, place the caret or select the text to replace in an ordinary multiline text area. Click **LXDraftChicory** in the extensions menu or pin it to the toolbar and click its icon. A separate editor opens. It starts empty.
3. Paste your own Markdown, pick a post and click **Insert post**. Check the exact plain text in the dialog and confirm. Only this post replaces the selection. Check the page yourself. The tool never submits a form, sends a reply or advances through a thread.
4. **Undo insertion** is available for this edit while the original field, value and selection remain unchanged. A new invocation replaces the old target. To work on another field, keep a copy of your draft and invoke the toolbar there. Disable or remove the unpacked extension from the extensions page when done.

If the original tab is no longer active in its window, its document, focus or selection changes, or the session expires, copy manually or refocus and reopen. Shorten the post if the field has a smaller maximum length. Restricted pages, frames, shadow editors, rich text, single-line fields and read-only fields are unsupported. Some sites intercept edits, rewrite content or autosave as soon as a field changes. Use only sites where you intend to disclose the inserted text. Undo cannot recall data a site already received.

## What the preview means

- Supported forms include `#` through `######` headings, simple dotted or numbered lists, `>` quotes, `**bold**`, single-backtick code, matching triple backtick or tilde fences and simple `[label](https://example.org)` links. Use flat lines and HTTP(S) URLs without spaces or parentheses. Formatting is local. Unrecognized syntax stays text. This is a small parser without nested formatting or full Markdown compatibility. HTML stays inert and preview links cannot be opened.
- Plain output removes heading and emphasis markers, retains list and quote cues, and keeps code content. For example, `- **Hello**` becomes `• Hello`. This tool neither collects Markdown from a page nor changes the site's rendering rules.
- Drafts can contain up to 30,000 UTF-16 units. Post limits range from 1 to 10,000 extended grapheme clusters, including line breaks. The default is 280. Site counts may differ, especially for links. The tool normalizes newlines, keeps lines together where possible, splits long lines at whitespace or grapheme boundaries and drops boundary whitespace. An indivisible URL or code span/block can exceed the limit. Adjust it before copying or inserting. Saving still includes these parts. A literal three-hyphen line can resemble an export separator.
- English is the default even with a Chinese system. Choose **简体中文** or **English** to change labels without translating the current draft. Only this explicit preference is stored in local storage, separately for file and extension. Unavailable storage limits changes to the current session. Invalid preferences fall back to English.

## Permissions and privacy

**activeTab** grants temporary access after a toolbar action. **scripting** runs packaged functions in the top document's isolated world to capture and recheck only the focused textarea, insert and undo. No persistent host access, `tabs` permission, background page scanning, clipboard reading, telemetry, uploads or remote code. The worker opens the editor and keeps no session state. If the initial probe fails, it can repeat that check once on the same active tab. It never retries a write.

The original field value (up to 100,000 UTF-16 units), selection and a subsequent edit are held in memory in that isolated document for comparison and undo. The editor receives status and selection length, never page text. Cleanup is requested on closing the editor, on replacement, on leaving the document and by a 15-minute timer. Browser suspension can delay timer cleanup. Clipboard and downloaded files remain under your control.

## Source

Extract **LXDraftChicory-Source.zip**. From its top directory, run `node build.cjs` with Node.js 20+ to recreate the self-contained HTML with the bundled icon and hashed inline script and style policy. Run `node --test tests/core.cjs`. See [desktop integration tests](docs/testing.md) for browser checks. The source folder `extension/` is directly loadable. Only the browser tests use Playwright. MIT, copyright 2026 xytlx.
