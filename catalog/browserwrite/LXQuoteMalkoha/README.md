# LXQuoteMalkoha

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Pair questions from a long public discussion with individual answers, check what is missing and copy one reply with source links. Version 0.1.1 runs locally in desktop Chrome or Edge. [简体中文](README.zh-CN.md)

![Reply editor with a fictional garden discussion](docs/preview.png)

## Start offline

Double-click **LXQuoteMalkoha.html** in a current desktop browser. Try the fictional discussion, then choose **Clear** to start fresh. Choose **Add quote**, paste a passage and optionally enter a public HTTP(S) URL. To practice, expand the sample page inside Add quote, select text in one paragraph and choose **Use selected text**.

The offline editor cannot read other tabs. The draft exists in the open page. Choose **JSON → Save .json** before closing or refreshing. **Import JSON** opens that file in either edition. Clear and replacement require confirmation. An invalid import preserves the existing draft.

## Select text on a web page

1. Extract **LXQuoteMalkoha-Extension.zip** to a folder you will keep. From source, use the extension folder directly.
2. Open **chrome://extensions** or **edge://extensions**. Turn on Developer mode, click **Load unpacked** and select the folder containing manifest.json. Pin LXQuoteMalkoha from the browser's extensions menu. Managed browsers may restrict these steps.
3. Select one passage on an ordinary public discussion page. Click the extension's toolbar icon. The draft opens in its own tab. Return to the discussion, select the next passage and click again. Clicking without a selection reopens the draft with instructions.
4. Click the pencil to edit the excerpt. Highlight a smaller part and choose **Keep selection**, or restore the original. Use arrows to move pairs. Click **Answered** to flag a reply for more work. Click the unanswered count to jump to the next gap. Deletion has an undo history while this editor is open.
5. Choose **Markdown** to check blockquotes, **Plain text** for a text reply or **JSON** for a reusable draft including original excerpts. Copy or save the current format. Preview copies Markdown. Review unanswered markers, links, mentions and formatting before you paste manually. The extension does not open a form, send or notify anyone.

## Privacy, permissions and limits

- **activeTab** gives temporary access to the tab where you clicked. **scripting** reads the current top-frame selection and its enclosing comment ID once. **storage** holds transfers and one temporary draft in browser session memory. The worker looks up the extension's own editor context to focus it. No tabs permission, host grants, standing content scripts, network service, telemetry or remote fonts.
- The extension draft survives closing the editor and worker suspension. Wait for the save indication before closing. A browser restart, extension update, reload or removal can erase it. Use **Clear** for deliberate removal. Keep a JSON backup before upgrades. Saved files and clipboard contents remain under your control. There is no older schema to migrate. To roll back, load a retained copy and import a compatible v1 draft.
- English is the default and fallback. English and Simplified Chinese are the only options. An explicit language choice persists locally, separately by edition. If storage is unavailable, switch within this tab. Language affects labels and generated markers. Quotes, answers, source fields and JSON do not change. Examples use the language active when loaded.
- Only select public text. Common private routes, forms and editors are excluded, but site privacy cannot be inferred reliably. Internal pages, some protected sites, embedded frames and very complex selections may not work. Use manual entry for eligible text. No history scan or author lookup.
- The editor keeps an enclosing comment-style ID when it can verify that element on the page. Otherwise it labels the link as a page. Queries and unrelated fragments are discarded. Routing, redirects, login state and dynamic pages can break links. Check each address. Clicking a source opens it in the browser. Combining a different path or origin prompts for confirmation. Imported provenance is supplied by the file.
- Maximum 50 pairs. Each quote and original may contain 4,000 UTF-16 units, each reply 8,000 and each URL 2,048. Use public HTTP(S) links without credentials or queries. UTF-8 JSON up to 6 MiB. Treat files as sensitive. Markdown retains reply markup. The preview does not execute HTML or emulate site-specific rendering.

## Build and verify

Use Node.js 22+ with no package install for the build or core tests. Run **node build.cjs** from the source root to rebuild the self-contained HTML from extension files. Run **node --test tests/core.cjs**. Browser checks additionally require Playwright and installed desktop browsers. See [test notes](docs/testing.md), [rights](RIGHTS.md) and [license](LICENSE).
