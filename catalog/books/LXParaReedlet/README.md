# LXParaReedlet

**0.1.1**  Updated window colors. Your files and saved preferences keep their existing format. Corrected fractional scaling at small window sizes.


[English](README.md) · [Simplified Chinese](README.zh-CN.md)

Paste a long passage, skip code blocks and listen one paragraph at a time. The highlighted paragraph stays in view as playback advances. Select an earlier paragraph to hear it again.

![English reader paused on the second paragraph, with one code block skipped](docs/preview.png)

## Run the portable app

1. On 64-bit Windows 10 or 11 with .NET Framework 4.8 or later, get **LXParaReedlet-Windows-x64.zip**. The source archive is for building the app.
2. Extract the ZIP to a folder you can write to. Double-click **LXParaReedlet.exe**. No installer or account is required. The program is unsigned. Check the source and compare the ZIP with the published SHA256SUMS.txt before opening it.
3. Choose **Try a sample** or paste text with **Ctrl+V**. Select **Open reader**, check the voice in the lower left and choose **Play**.

The app starts in English. Use **Simplified Chinese** in the top right to switch languages, or **English** to switch back. Your text, selected paragraph, size and playback state stay in place. Choose the speaking voice separately.

## Follow the text

- Blank lines separate paragraphs. Turn on **Split at each line** for notes with single line breaks.
- **Skip code blocks** is on by default. It recognizes backtick and tilde fences of three or more characters and lines indented by four spaces or a tab. An unclosed fence hides the rest of the passage. If text is missing, use **Edit text** and check the source or turn skipping off.
- Basic headings and list items get their own rows. Simple link labels and bold text are kept. Other Markdown syntax may remain. Long paragraphs are divided into passages of up to 600 UTF-16 units. The original stays in the editor.
- Select a paragraph to jump to it. Use the curved arrow to replay it. **A−** and **A+** adjust text size from 16 to 40. Speed uses Windows voice steps. A speed or voice change during playback restarts the paragraph. While paused, it returns the paragraph to its ready state.
- **Save text** writes the displayed reading list to a UTF-8 text file with blank lines between passages. Skipped blocks and audio are excluded. Keep the original separately if you need its formatting.

| Action | Shortcut |
| --- | --- |
| Open reader, then play or pause | Ctrl+Enter |
| Previous or next paragraph | Alt+Left or Alt+Right |
| Replay current paragraph | Ctrl+R |
| Stop at the current paragraph | Esc |
| Adjust text size | Ctrl+Plus or Ctrl+Minus |
| Save reading text | Ctrl+S |
| Open help | F1 |

## Voices and privacy

Speech requires a compatible Microsoft desktop voice already installed on Windows. The selector lists supported local SAPI tokens with their voice data present. Some voices available to other Windows features may be absent. If speech fails, try another matching voice. If none works, use the size and navigation controls for manual reading.

The app makes no network requests, downloads no voices and does not record audio. It keeps text in memory until you exit, except for files you choose to save. It remembers only an explicit language choice in `%LOCALAPPDATA%\LXParaReedlet\language.txt`. If writing fails, the selection lasts for the session. Remove the extracted files and that optional preference to uninstall.

## Build and verify

Use 64-bit Windows PowerShell 5.1 in the source directory.

```powershell
powershell.exe -NoProfile -NonInteractive -STA -ExecutionPolicy Bypass -File build.ps1
powershell.exe -NoProfile -NonInteractive -STA -ExecutionPolicy Bypass -File tests/verify.ps1 -Exe bin/LXParaReedlet.exe
```

See [testing](docs/testing.md), [release notes](CHANGELOG.md), [rights and dependencies](RIGHTS.md) and the [MIT license](LICENSE).
