# LXSnapshotReel

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Find an older draft by following one exact file path through a series of backup lists. LXSnapshotReel is a free, offline HTML viewer. It reads exported inventories and produces review reports. It has no repository connection, password prompt or restore function.

[Read in Simplified Chinese](README.zh-CN.md) · [Testing and rebuild](docs/testing.md) · [License](LICENSE)

![English sample timeline showing a change in content and a missing list](docs/preview.png)

## Open the viewer

1. Save **LXSnapshotReel.html** from the release assets to a local folder. The source ZIP is for developers. If you have the source instead, run `node build.cjs` in its root.
2. Double-click the HTML file or open it with a desktop browser. No server, account or installation is required. The first launch uses English. The top bar switches between English and Simplified Chinese without clearing the current view.
3. In the built-in example, expand **Content changed**. The file size stayed at 428 KiB while the supplied SHA-256 changed. Click the filename to find another path. Click a snapshot or size bar to jump to its evidence.
4. Choose **Import lists**. Select all exports for one comparable series together. A successful import replaces the current view. An error keeps it intact. **Load sample** returns to the example after confirmation.
5. Choose **Export** for the selected path. JSON preserves original fields. The spreadsheet CSV uses localized headings and prefixes formula-like strings with an apostrophe. Review the original lists and verify the chosen version in your backup software before restoring.

## Get lists from restic

Use your own configured terminal with access to your repository. In a new output folder, create an optional index for the same series. Then run the second command for each snapshot, replacing `ID` in both places. Use a different output name each time. Redirection overwrites existing files.

```sh
restic snapshots --json > index.json
restic ls --json ID > list-ID.jsonl
```

Use a UTF-8 shell such as PowerShell 7 or a macOS terminal. Check the commands succeeded. Select the index and lists together. The [restic output format](https://restic.readthedocs.io/en/stable/075_scripting.html#ls) has one snapshot header followed by node records. Both message-type field names are recognized. Only regular files are compared. These lists supply metadata without a file digest. Do not use snapshot or tree IDs as file hashes.

An index entry without a matching list becomes **List missing**. Omit unrelated snapshots from your index. Without an index or explicit CSV record, a gap in dates tells us nothing about missing lists. Check the completeness box only after verifying that every restic listing covers the same scope without filters or omissions. Different declared hosts or root sets disable this confirmation. Review any mixed series separately.

## Prepare CSV files

**Import lists → Download example CSV** gives you an editable example. Use UTF-8, a comma delimiter and the header below. Quote fields containing commas, quotes or line breaks. Double embedded quotes.

```csv
snapshot,time,path,size,mtime,sha256,coverage
a,2026-09-01,/Work/Notes.txt,512,2026-08-31,,complete
b,2026-09-02,,,,,missing
c,2026-09-03,,,,,complete
d,2026-09-04,/Work/Notes.txt,620,2026-09-04,,partial
```

| Field | Meaning |
| --- | --- |
| snapshot, time, path | Required columns. Use a unique snapshot ID, one capture time per snapshot and the original full path. Use YYYY-MM-DD at UTC midnight or ISO time with seconds and a zone such as Z or +08:00. |
| size, mtime | Optional nonnegative integer bytes and modification time in the same date format. |
| sha256 | Optional 64-digit hexadecimal digest of the file. Supplied hashes are compared as claims without reading the original file. |
| coverage | Optional. Use partial by default, complete for a verified full list, or missing for an unavailable list. Use one row with all file fields empty for a missing or empty inventory. |

Keep each snapshot in one file. A CSV can contain multiple snapshots. Each path occurs at most once per snapshot. Keep coverage and time consistent across its rows. Distinct snapshots require distinct capture times. The viewer sorts by instant and displays UTC. Open a row for original timestamp precision.

## Interpret the timeline

- Paths match exactly, including case and separators. Search ignores case. Another directory with the same filename is a separate history. A disappearance means a path stopped appearing in complete inventories. It cannot establish deletion or a rename.
- An unlisted path in an unconfirmed list remains unknown. Gaps do not reset the last known record. **Compared with** identifies the baseline. **Reappeared** follows a confirmed absence.
- Matching metadata cannot establish identical content. A digest mismatch is evidence of a content change. Equal hashes with different sizes trigger a conflict. Check the source if evidence conflicts.
- The chart shows relative size for up to 40 snapshots. Import limits are 250 files, 32 MiB combined, 500 snapshots and 100,000 records. Split larger series, allowing an overlapping snapshot if you need a comparison at the boundary.

Only an explicit language choice is saved in browser storage when available. Reloading clears imported lists. Report files can expose paths, hostnames and hashes. Keep them private. To upgrade or roll back, open the desired saved HTML file and import your original lists again.

Tested on Windows 11 with Edge and Chrome. macOS has not been tested. See [rights and attribution](RIGHTS.md).
