# LXRoomRibbon

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


[English](README.md) · [Simplified Chinese](README.zh-CN.md)

Compare meeting room calendars on one offline timeline. Inspect double bookings and find possible gaps before checking the live calendar. LXRoomRibbon cannot reserve rooms or see changes made since export.

![English timeline with five sample rooms and a magnified 30-minute overlap](docs/preview.png)

## Open the app

1. Save **LXRoomRibbon.html** from the release assets or extract **LXRoomRibbon-Source.zip** and find the same file inside. Keep the .html extension.
2. Double-click the file. If it opens in an editor, choose **Open with** and a current desktop browser. No server, account, installer or network connection is required.
3. The first launch opens five fictional calendars in English. Use the language switch at the top to choose English or Simplified Chinese. If browser storage is blocked, the choice lasts for this session only.

Tested on Windows 11 in Edge and Chrome. The standalone file is designed for macOS desktop browsers as well. macOS has not been tested.

## Compare your calendars

- Export **one UTF-8 .ics file per room**. Use distinct calendar names. Select **Import ICS** and choose the entire batch together. Each import replaces the previous view. The calendar name takes priority over the file name.
- The initial day comes from the earliest readable start in UTC. Choose the inclusive start and end dates, daily hours and display zone. Check the fallback zone for floating times and all-day dates. A calendar's X-WR-TIMEZONE takes priority over that fallback.
- Select a striped interval or use the arrows in **Conflict lens**. Each conflict covers a period with the same overlapping bookings in one room. Adjacent meetings do not overlap. Day arrows move inside the selected range.
- Check **Files** for modification times, latest event stamps and warnings. These times and the import clock do not establish freshness or prove complete coverage. Verify your exports cover the entire selection before checking the coverage box. **Possible gaps** excludes calendars with detected problems. Changing the range, hours or zones clears confirmation.
- **Export CSV** covers all rooms in the selected range. Start and end instants use ISO UTC. The date, file and snapshot times use the display zone. A booking spanning multiple visible days has a row for each day with its original endpoints. Gaps and conflicts are clipped to visible hours. The file contains names and meeting titles. Review it before sharing.
- To start over, choose **Load sample** or reload. The app reads local files in memory and saves only your explicit language preference. Original calendars are never changed.

## Limits and recovery

Choose 1–14 days within 1900–2100. Import up to 24 files of 2 MiB each, 8 MiB combined. Oversized batches leave the previous view in place. For other warnings, review the source and replace the full batch with fresh exports, preferably UTC.

The reader supports a subset of iCalendar VEVENT. It uses UID, SEQUENCE and DTSTAMP to resolve revisions. It handles cancellations, transparent events, all-day dates, basic durations, RDATE, EXDATE, single-instance exceptions and common daily, weekly, monthly and yearly rules. Monthly rules support a single matching positive month day. Weekday lists are supported for daily and weekly rules. Tentative reservations count as busy.

Unsupported rules, missing durations on timed events, unresolved zones, ambiguous local timestamps, duplicate room names and processing limits can leave a partial view. Browser time-zone data is used. Custom VTIMEZONE transitions are not evaluated. For calendar exports that depend on embedded rules, gaps are withheld. A calendar can contain omissions the reader cannot detect. Always confirm availability at the source.

## Development

Run `node build.cjs` to regenerate the standalone HTML from `src/` and `icon.svg` without third-party build dependencies. See [Testing](docs/testing.md), [Release notes](docs/release-notes.md), [Rights](RIGHTS.md) and the [MIT license](LICENSE).
