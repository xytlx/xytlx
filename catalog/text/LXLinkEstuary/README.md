# LXLinkEstuary

**0.1.1**  Updated window colors. Your files and saved preferences keep their existing format.


[English](README.md) · [Simplified Chinese](README.zh-CN.md)

LXLinkEstuary checks double-bracket links before you move Markdown notes to a different editor. Select a folder, inspect missing and ambiguous targets, then save a separate copy with relative Markdown links for the unique matches.

![A folder of eight fictional notes with a selected link and its proposed relative path](docs/preview.png)

## Run on Windows

1. Use 64-bit Windows with .NET Framework 4.8 or later. Choose **LXLinkEstuary-Windows-x64.zip** from the release files. The Source ZIP is for developers.
2. Right-click the downloaded ZIP, choose **Extract All**, and open the extracted folder.
3. Double-click **LXLinkEstuary.exe**. No installation, account or network connection is required. This build is unsigned. Verify the source and checksum before running it.
4. English is the default. Use the upper-right language buttons to switch between English and Simplified Chinese at any time.

## Check a notebook

1. Pause editing and sync. Click **Choose notes folder** and select a local folder containing UTF-8 `.md` files. Subfolders are included.
2. Select a source file or folder on the left. Choose a status to narrow the list. Select any row to see its line and column, candidates and proposed rewrite. Use **All notes** and **All** to clear both filters.
3. Click **Save a copy** and choose an existing folder outside the source. The status bar names a new `Link copy …` folder. Hover over the message for its full path. Open `notes` for all Markdown copies and `report.txt` for the complete report, including unresolved links. Filters never limit the export.
4. Check the result in your destination editor, especially anchors. Keep the originals. To undo an export, discard just the new folder. If a save is interrupted, discard any partial folder and retry. Use **Rescan** after changing notes.

For example, if the only matching file is `Water/Tides.md`, a link from `Atlas.md` written as `[[Tides|Tide tables]]` becomes `[Tide tables](Water/Tides.md)`. Two different files called `Lookout.md` leave `[[Lookout]]` unchanged.

| Status | Meaning in the copy |
| --- | --- |
| Ready | One note matches. An optional heading must also be confirmed. |
| Missing | No indexed note matches. Keep the link. |
| Ambiguous | Multiple files match. Keep the link and report all candidates. |
| Review | A heading, path or syntax needs manual review. Keep the link. |

## Matching and limits

- A bare filename matches anywhere in the selected tree, case-insensitively. The `.md` extension is optional. Slash paths are checked from both the root and the source note's folder. Use `./` to specify the latter. No fuzzy matching or automatic tie-breaking.
- A pipe supplies display text. Metadata aliases are not indexed. Simple `[[Note#Heading]]` and `[[#Heading]]` references require an exact, unique plain heading introduced by one to six hash signs. Letters, digits, underscores, hyphens and single spaces are supported. Fragments are lowercased, spaces become hyphens and paths are percent-encoded. Editors can use different anchor rules.
- The scanner skips fenced and inline backtick code, indented code, escaped openers, HTML comments and initial front matter. It also recognizes tilde fences. Embedded notes, block references, parent traversal and external targets stay unchanged. Malformed or complex nested Markdown can be skipped. This is a focused scanner with no editor integration.
- Only `.md` notes are copied, including notes with no links. Images and other attachments must be moved separately. Existing Markdown links are not validated. UTF-8 BOMs and line endings are preserved.
- Choose a regular, stable local folder. A junction, symbolic link, inaccessible path, invalid UTF-8 note or changed source can stop processing. Shorten long paths or work from a smaller local copy. Limits are 8 MiB per note, 64 MiB total, 10,000 notes, 50,000 links, 100,000 candidate paths and 100,000 directory entries. Very long links are rejected.
- Only the explicit language choice is stored in local app data under `LXLinkEstuary/language.txt`. Invalid settings fall back to English. If saving preferences fails, the selection still works for the session. System dialogs follow Windows. Reports contain note names and link text, so handle them like your notes.

## Build and test

Use Windows PowerShell 5.1 from the extracted source directory.

```powershell
powershell.exe -NoProfile -NonInteractive -STA -ExecutionPolicy Bypass -File .\build.ps1
powershell.exe -NoProfile -NonInteractive -STA -ExecutionPolicy Bypass -File .\tests\verify.ps1 -Exe .\bin\LXLinkEstuary.exe
```

See [Testing](docs/testing.md), [Release notes](docs/release-notes.md), [Rights](RIGHTS.md) and the [MIT License](LICENSE).
