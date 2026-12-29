# LXEventKalmia

[简体中文](README.zh-CN.md) · Windows x64 · 0.1.0 · MIT

Explore a local photo folder on a timeline, adjust event boundaries and export a list. Originals stay in place. The app has no account, network client, face analysis or background service.

## Start

1. Double-click **LXEventKalmia.exe** on Windows with .NET Framework 4.8 or later. The portable executable is unsigned. Verify its source and SHA-256 before opening. The Source ZIP is for rebuilding.
2. Choose **Open folder** or drop a local folder onto the window. The scan includes subfolders. Cancel keeps the previous results. Check **skipped** for examples of unreadable entries.
3. Use the year selector and month buttons to jump. The monthly count sits below two-day bars, with days 29–31 in the last bar. Select a thumbnail to inspect the time and preview. Click the preview to enlarge it.

The first launch is in English. Switch with **简体中文** and **English**. Only an explicit choice is stored in the local application data folder under LXEventKalmia/language.txt. Unrecognized settings fall back to English. If the file is unwritable, the switch works for this session. Windows dialogs use the system language.

## Organize

The default gap is 60 minutes. Only a **longer** interval starts a new event, even across midnight. Enter 1–525600 whole minutes and choose **Regroup** to replace manual names and boundaries after confirmation.

- **Split before photo** starts a new event at the selected image. **Merge with previous** keeps the earlier name.
- Type a name and press Enter or **Apply**. Esc discards the pending name. Clear and apply to restore automatic numbering.
- Undo up to 40 edits with **Undo** or Ctrl+Z outside text fields. Arrow keys move on the sheet. Enter enlarges the selected image. Esc closes the enlarged view.

## Save and share

**Save project** (Ctrl+S) writes a .kalmia file with the absolute folder path, event names, cuts, gap and a metadata fingerprint. Keep this private. Use **Open project** with a trusted file and confirm the displayed folder. Keep the folder contents unchanged. If an indexed photo is added, removed, renamed or retimed, rescan to make a new project. The fingerprint checks path, length, modification time, capture time, offset and orientation. It cannot detect every possible edit to the pixels.

**Export CSV** writes UTF-8 with relative paths, event numbers, custom names, dates, offsets and sources. Automatic titles have an empty name field. Undated rows have no event number. Spreadsheet formula prefixes receive a leading apostrophe. Review the list for private information before sharing. Saving a project or CSV never embeds photos. Windows may retain dialog history.

## Scope

- JPEG (.jpg, .jpeg) and PNG, up to 100 megapixels per image. Windows codecs determine which metadata is available. JPEG EXIF is the tested dated workflow. PNG may be undated. RAW, HEIC, links, online placeholders and network drives are outside the supported workflow.
- Ordering uses EXIF DateTimeOriginal at one-second precision in **camera wall time**, with an ordinal relative-path tie break. Available OffsetTimeOriginal values are displayed separately. Mixed time zones and unsynchronized camera clocks can misorder real-world events. No file-time fallback is applied.
- **Undated** is a separate section. These files are included in CSV. Thumbnail decoding is lazy, so some damaged images may first fail when viewed. This is a catalog, not a backup. Keep originals and projects together when archiving.

[Build and verification](docs/testing.md) · [Rights](RIGHTS.md) · [License](LICENSE)
