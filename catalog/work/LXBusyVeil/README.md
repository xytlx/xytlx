# LXBusyVeil

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


[Read in Simplified Chinese](README.zh-CN.md) · [Testing](docs/testing.md) · [Release notes](CHANGELOG.md)

Share a one-time picture of when you are busy. Combine local calendar exports, check the time blocks and download a PNG. No account or network connection is required.

![English preview of a week with busy periods and a file picker](docs/preview.png)

## Open it

1. Save **LXBusyVeil.html** from the release assets to a local folder. You only need this file. If you have the source ZIP, extract it and use the HTML inside.
2. Double-click the HTML on Windows or macOS. If a text editor opens, use **Open with** and select a current desktop version of Chrome or Edge. No server or installation is required. Only Windows has been tested.
3. Start with the example week. Choose **English** or **Simplified Chinese** at the top. English is the default. The page remembers an explicit choice when local storage is available.

## Share a time window

1. Export your calendars as UTF-8 `.ics` files. Use **Choose ICS files** or drop them together in the file area. Each selection replaces the previous batch. Use exports you are authorized to process.
2. Choose the start and end dates, both inclusive, and the display time zone. UTC is selected initially. If no time blocks appear, try **Show first event** or change the dates. The arrows move one selected range at a time.
3. Check every week in the preview. Purple means busy. **View time list** gives the minute boundaries even for small blocks. A blank area does not guarantee availability.
4. Choose **Download PNG** and look for `busy-times.png` in your browser's downloads. Your browser may number duplicate names. Send only the reviewed PNG. Use **Clear** to discard the loaded batch. The original calendars are unchanged.

The picture is static. Review it again after schedule changes. Dates, offsets and patterns can reveal personal routines. Avoid sharing more days than necessary.

## What gets included

- The PNG contains dates, a clock scale with UTC offset and merged time blocks. It excludes filenames, event text, contacts, links, app branding and ancillary PNG chunks. Only the language preference is written to local storage. The page keeps calendar input in memory while in use.
- One batch accepts up to 20 files and 8 MiB total. Select 1–31 days in 1900–2199. Large or complex expansions can reach additional safety limits. Reduce the input period or split the batch and review each result.
- The app reads calendar events. Cancelled and transparent entries are excluded. Tentative events count as busy. Tasks, journals and alarms are ignored. An all-day end date is exclusive. An all-day start alone covers that day. A timed start alone has zero duration. Adjacent and overlapping intervals merge after outward rounding to minutes.
- UTC and standard regional identifiers use the browser's time-zone data. Embedded definitions do not replace those rules. Floating times and all-day dates follow the display zone. Use UTC exports for custom zones. The fixed clock scale cannot represent a 23- or 25-hour day. Select UTC or a different date range if a clock change blocks output.
- Common daily, weekly, monthly and yearly series support interval, count or inclusive end, selected weekdays, month and month-day filters, week starts, date additions and exclusions, and single-event moves or cancellations. Keep each series and its exceptions in the same file. Files are independent snapshots.
- Unsupported rules, unresolved exceptions, unknown zones or invalid files block the batch. Examples include sub-daily repeats, `BYSETPOS`, period-valued additions and changes to all future occurrences. Export those occurrences individually from the original calendar. An empty result cannot be downloaded.

## Source and verification

The release contains the standalone HTML, `LXBusyVeil-Source.zip` with source and tests, and `SHA256SUMS.txt` with hashes for both files. See [Testing](docs/testing.md) for verification and rebuild instructions. Keep an older HTML file in a separate folder if you need to switch versions.

[MIT license](LICENSE) · [Rights and scope](RIGHTS.md)
