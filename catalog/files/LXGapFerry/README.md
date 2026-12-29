# LXGapFerry

**0.1.1**  Updated window colors. Your files and saved preferences keep their existing format.


[English](README.md) · [Simplified Chinese](README.zh-CN.md)

**Fill gaps in a local backup without replacing existing files.** LXGapFerry 0.1.1 compares two folders by relative path and SHA-256. The left folder supplies the files. The right folder receives only missing files.

![English preview with missing, identical, different and backup-only files](docs/preview.png)

## Run on Windows

1. Use **LXGapFerry-Windows-x64.zip** on 64-bit Windows with .NET Framework 4.8 or later. **LXGapFerry-Source.zip** is for rebuilding.
2. If you have the checksum list, compare the ZIP with its entry in `SHA256SUMS.txt` using `Get-FileHash .\LXGapFerry-Windows-x64.zip -Algorithm SHA256`.
3. Choose **Extract All** in File Explorer. Open the extracted folder and double-click **LXGapFerry.exe**. No installer, administrator privileges or account are required. The executable is unsigned. Verify its origin before use and keep Windows protections enabled.
4. First launch is in English. Select **English** or **Simplified Chinese** in the upper right to switch without losing your work. The second button is labeled in Chinese. Windows controls the language of system dialogs.

## Make a backup

Choose two existing, separate local folders. Close editors and keep both drives connected. Select **Preview** for a read-only comparison. Hover over a folder name for its full path or a result for file details. The size column uses the source size when available.

| Result | What happens |
| --- | --- |
| Missing | Copy the file to the same relative path after confirmation. |
| Identical | Keep the existing backup. |
| Different | Skip the path. Review the two versions yourself. |
| Backup only | Leave the backup in place. |

**Review copy** shows both full paths and the total. Check them carefully. Filters change the view only. **Confirm copy** includes every missing file. Choose **Back** to return without writing. If nothing is missing, the main button offers another scan.

Select **Export log** before another scan, changing folders or closing the app. Choose a new JSON filename outside both folders. The record includes relative names, sizes, SHA-256 hashes, UTC times, status codes and localized results. It can identify private files. No log is saved automatically.

## How safeguards work

The app checks the trees again after confirmation. It pins directory handles, opens one path component at a time, checks file identity and change information, and denies concurrent writes to the source file being read. Each new file is staged exclusively beside its destination, flushed, read back and checked against the preview. The final rename refuses replacement if another file wins the race.

- **Stop** interrupts work at a safe check. Files already added remain. The operation is per file, with no batch rollback or continuous snapshot of a changing drive.
- If a file changes, storage disappears or access fails, inspect the result, reconnect the drive if necessary and scan again. A forced exit or sudden power loss can leave new directories or a `.lxgap-*.part` file. Check the disk and inspect any such file before retrying. There is no automatic cleanup of old files.
- Keep each full source, backup and log path within 259 UTF-16 code units, counting the drive, separators and filename. A longer backup root can push an otherwise valid filename over this limit. Preview checks the proposed destinations before copying. Shorten the names or choose a shallower folder and retry.
- Use ordinary local folders on drive letters. The tested filesystem is NTFS. The app rejects overlapping trees, reparse points including junctions, offline or encrypted items, file/folder conflicts, ambiguous paths, network shares and trees deeper than 128 subfolders. Filesystem support for stable identifiers and change times varies.
- The backup contains main file contents and relative names. Empty folders, alternate streams, original timestamps, permissions and relationships between hard links are outside its scope. Keep independent recovery copies. No mirroring, reverse sync, version history or automatic updates are provided.

## Privacy and maintenance

The app runs offline. It saves only an explicit language choice under `HKCU\Software\LXGapFerry`. An invalid or unreadable preference defaults to English. Use `LXGapFerry.exe --session-only` to skip reading and saving that preference. Windows may maintain its own shell history.

To update, extract a new build to a separate folder. Retain the old executable for rollback. To uninstall, close the app and remove its program folder. Backups and exported logs remain separate.

See [Build and test](docs/testing.md), [Release notes](CHANGELOG.md), [Quick start](QuickStart.txt), [Rights](RIGHTS.md) and the [MIT license](LICENSE).
