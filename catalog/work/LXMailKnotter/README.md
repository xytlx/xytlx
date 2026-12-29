# LXMailKnotter

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


[English](README.md) · [Simplified Chinese](README.zh-CN.md)

Turn a batch of saved email messages into a task list. Review subjects, senders and sent dates side by side with editable tasks, then save a CSV or Markdown checklist. Everything runs in one offline HTML file.

![Example messages and editable tasks in the English workspace](docs/preview.png)

## Open the app

1. Save [LXMailKnotter.html](LXMailKnotter.html) to a local folder. If a code viewer opens, use its raw file download. If you have the source ZIP, extract it and find the HTML file in the top folder.
2. Double-click the file on Windows or macOS. If it opens as text, use **Open with** and choose a desktop browser. Windows Edge and Chrome were tested. macOS remains untested.
3. Try the editable example batch. English is the default. Use the language buttons at the top to switch between English and Simplified Chinese. The app remembers only your language choice where browser storage is available.

You need no server, account, extension or package installation. To remove the app, delete the HTML file. Keep a previous copy if you want to switch versions.

## Make a list

1. Save your messages as individual `.eml` files in your mail app. Drop them into the window or select **Choose .eml files**. The first successful import replaces the examples. Later imports append rows.
2. Open a message in **Inbox** or use its envelope under **Source** to check the original fields. Inbox search filters only the left pane. Type over a task name and check the rows to include. Dates are optional. **Set due date** updates all checked rows. **Undo dates** reverses the last batch date change before another date edit or import.
3. Choose **CSV** or **Markdown** and **Preview**. Export the checked tasks and look in your browser's downloads. Export before refreshing or closing the window. The app keeps no task history.

Repeated Message-IDs remain visible and start unchecked. Each reply stays separate. Thread numbers come from linked Message-IDs, References and In-Reply-To headers. A blank subject needs a task name before export. **Select all** includes duplicates. Check your choices before sharing.

## Limits and privacy

- Manual import only. No mailbox connection or forwarding service. Use files you have permission to process. MSG, mailbox archives and attachments are outside the scope.
- Up to 500 messages per list. Batches over 500 are skipped. Smaller batches fill the available rows and report any skipped files. The 256 KiB header scan stops at the first blank line. Only header bytes are decoded. The last read block can extend past the separator. No message HTML, remote images or attachment contents are processed.
- Common folded MIME words and UTF-8 are supported. Unsupported encodings and malformed fields can need manual review. The first repeated header wins. Only recognizable bracketed IDs link messages. Sent dates retain the stated offset. Due dates are calendar dates you choose.
- CSV is UTF-8 with a byte order mark. Quoted fields with formula-like prefixes receive a leading apostrophe. Import columns as text in spreadsheets. Markdown uses code spans to keep values literal. Both exports can contain names, addresses, subjects and filenames. Inspect them before sharing.
- File access, date widgets and download prompts depend on your browser. If a file is skipped, save a fresh EML copy locally and check the import report. If export is disabled, check a task and correct any marked name or date.

## Source

Run `node build.cjs` to rebuild from the included sources. See [Testing](docs/testing.md), [Release notes](CHANGELOG.md), [Rights](RIGHTS.md) and the [MIT license](LICENSE).
