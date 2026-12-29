# LXPruneHarebell

Hide just the parts you don't want to print. Pick a block on a live page with the browser extension, or open the standalone file to make a text-only printout. Restore individual sections in any order before printing.

[简体中文](README.zh-CN.md) · [Test notes](docs/testing.md) · [Rights](RIGHTS.md)

![Print setup with a sample journal article](docs/preview.png)

## Print a text document

Double-click **LXPruneHarebell.html** in a recent desktop Chrome or Edge browser. The example is ready to edit. The file works offline with no installation.

1. Choose **Import document**. Paste text, or select a UTF-8 TXT, Markdown or HTML file. Choose **HTML** for pasted markup. Check the draft and choose **Import sections**. Import replaces the current working copy. Cancel leaves it unchanged.
2. Click a block on the paper to hide it. The right-hand list stays in source order. Use an eye button to toggle any block, **Undo hide** for the most recent exclusion, or **Restore all**.
3. Choose **Preview**, then **Print…** to check page breaks. Select a printer or Save as PDF in the browser. Screen zoom does not set print scale. Turn off browser headers and footers if you don't want the path, URL or date on paper.

Use blank lines between text blocks. One to three leading # signs followed by a space mark headings at the start of a block. This is a small text importer, not a full Markdown renderer. HTML is parsed in a detached template. The page builds new blocks from text only. Images, scripts, styles, forms and embedded frames are omitted. Layout, visibility rules, tables and line breaks can change. Text hidden by site CSS may appear. Check the result before printing. The limit is 1 MiB and 500 sections per import.

**Alt + /** opens action search. Type a word and use the arrow keys. Enter moves focus to the action, Esc returns to the previous control. The Help window can replace an imported draft with the example. Reloading clears the working copy.

## Pick parts of a live web page

1. Extract **LXPruneHarebell-Extension.zip** to a folder you will keep. Go to `chrome://extensions` or `edge://extensions`, enable Developer mode, choose **Load unpacked** and select the folder containing `manifest.json`. From the source package, select `extension/`.
2. Open an ordinary HTTP or HTTPS page. Click LXPruneHarebell in the extensions menu. Click a page element and inspect the purple outline. Choose a parent tag to expand the selection. **Hide selection** hides the outlined block. Use ⇄ to move the panel. For keyboard selection, Tab to a link, then press Alt + Enter.
3. Use **Preview** for a clean screen view and **Print…** for native print settings. The site controls its own print styles. The panel is omitted from printing. Use individual restore buttons or **Restore all**. Esc or × restores remaining changes and closes the tool. Refreshing the page resets the session.

The picker targets the main HTML document only. It does not enter frames or shadow trees. Browser pages, extension stores, local files and built-in PDF viewers may block access. An exclamation badge indicates that the tool could not start. Use an ordinary page instead. Browser or organization policy can restrict unpacked extensions. To uninstall, close the picker first, then remove the extension on the extensions page.

Live selection hides elements in place using a temporary display override. Restoring a nested child leaves any hidden parent in effect. Sites can replace nodes or override edits. Screen preview is continuous. Check the native preview for final pagination, dynamic content and site-specific print changes. This is a presentation aid, unsuitable for redaction or bypassing access controls.

## Language and privacy

English is the default. Use **简体中文** or **English** to switch without losing the current selection. Only an explicit language choice is saved locally, separately in the HTML tool and the extension. When storage is unavailable the choice lasts for that session. Imported text, page contents, URLs and selections are never saved by this tool. It makes no network requests, runs no user scripts and uses no analytics or external libraries. A live site can still run its own scripts, observe style changes and load resources. Your browser and print destination handle print jobs.

The extension uses `activeTab` for temporary access after a click, `scripting` to run its packaged picker in that tab, and `storage` for the language choice. No persistent host permissions, content scripts or filtering rules are installed.

## Source

Version 0.1.0 is the first release. Both tools run without Node. For development use Node.js 22+ and run `node build.cjs` and `node --test tests/core.cjs` from the source root. [Browser tests and manual checks](docs/testing.md) use isolated profiles. No cloud service or developer account is required.

MIT · Copyright 2026 xytlx
