# LXDiaryQuay

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


[English](README.md) · [Simplified Chinese](README.zh-CN.md)

Read journal entries from one or more iCalendar files and save them as individual Markdown notes. LXDiaryQuay 0.1.1 runs offline in one HTML file. It works with **VJOURNAL** entries, including undated notes.

![The English interface showing a calendar, a journal index and an open entry from the sample](docs/preview.png)

## Open the app

1. Save **LXDiaryQuay.html** from the release to a local folder. Keep the .html extension. The source archive is for rebuilding the app.
2. Double-click the file. If a text editor opens, use **Open with** and choose a desktop browser such as Edge or Chrome. No installer, account or server is needed.
3. Start with the built-in sample. Select October 24 to see two entries from the same day. Choose **All entries** to reset the view.
4. Use the language buttons at the top to switch between English and Simplified Chinese. A fresh session defaults to English. The app remembers your choice when the browser permits local preferences.

## Move your journal

1. In your calendar software, export **journals or notes** as UTF-8 .ics files. Back up the originals. An ordinary event calendar may contain no journals.
2. Click **Open ICS** and select the files together, or drag them onto the page. A successful import replaces the current view. Check skipped files and the **Undated** count.
3. Choose a marked date or a source. Search by title, body, source filename, UID or date such as `2025-10-24`. Month arrows skip empty months. The list can show newest or oldest first. Use the up and down arrow keys on a focused entry to browse.
4. Open the source line below an entry to inspect its identifiers and timestamps. Choose **Save Markdown** for one entry, or **Export ZIP** for the entire filtered list, including entries beyond the visible page. The number on the ZIP button is the file count.
5. Check your browser's downloads, extract the ZIP and open a few .md files before moving your backups. If a download is blocked, allow downloads for the local page and retry.

## What the export keeps

Each entry gets a separate UTF-8 Markdown file. The date, input file number and entry number keep repeated titles and UIDs distinct within a batch. The heading is followed by literal text blocks for the body and source fields. This preserves whitespace and keeps embedded markup inert in standard Markdown readers. Metadata includes the source filename, UID, original DTSTART and available timestamps.

Dates follow the calendar day and time as written. Times in different zones are sorted by displayed clock time. Missing or invalid dates stay undated, even with a DTSTAMP. Repeated descriptions are separated by a blank line.

## Scope and privacy

- Use complete VCALENDAR objects with direct VJOURNAL children. Events, tasks, attachments, rich HTML alternatives, recurrence expansion and synchronization are outside this release. Keep the ICS files for full fidelity.
- Each batch accepts up to 100 files, 16 MiB total and 10,000 entries. Split larger exports. A malformed or unreadable file is skipped. If nothing is imported, the previous view remains available.
- The app makes no network requests. Only the language preference uses local storage. **Clear view** empties the current journal. Reloading returns to the sample. Downloads are unencrypted and can contain private text and source identifiers.
- Windows desktop Edge and Chrome were tested. macOS desktop browsers are intended targets and have not been verified on a Mac.

## Source

Extract **LXDiaryQuay-Source.zip** and open its top-level folder. With Node.js 22 or later, run `node build.cjs` to generate **LXDiaryQuay.html** there. The build uses only Node.js built-ins.

[Testing](docs/testing.md) · [Release notes](CHANGELOG.md) · [Rights](RIGHTS.md) · [MIT license](LICENSE)
