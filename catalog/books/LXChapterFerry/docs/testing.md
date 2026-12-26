# Build and test LXChapterFerry 0.1.0

Use **64-bit Windows PowerShell 5.1** on Windows with .NET Framework 4.8 or later. Start in the root of the extracted source. The build uses the system C# compiler, renders the paths in icon.svg and embeds the UI and icon in a single x64 executable. There is no package restore.

```powershell
powershell.exe -NoProfile -NonInteractive -STA -ExecutionPolicy Bypass -File .\build.ps1
powershell.exe -NoProfile -NonInteractive -STA -ExecutionPolicy Bypass -File .\tests\verify.ps1 -Exe .\bin\LXChapterFerry.exe
```

For a downloaded EXE, replace the path after `-Exe` with its actual location. Run the verifier only against a trusted build. It loads that assembly and executes its code. A failure throws and returns a nonzero process exit code. Use a new PowerShell process after rebuilding.

## Automated coverage

The verifier generates original UTF-8 chapters and two illustrations in a unique temporary folder. It injects a preference file under that folder and renders the actual WPF controls off screen. It passes an in-memory file drop to the import handler and invokes controls. It calls the save operation with a test path in place of the system file picker. No interaction with a live desktop or clipboard is required.

- Check English startup, both language choices, persistence, invalid and unwritable preferences, editing state, section selection and multi-page navigation.
- Exercise duplicate imports and titles, non-ASCII filenames, two images with identical names, changes in chapter order and links to repeated headings. Check book metadata independently of UI language.
- Catch a missing picture, missing chapter, bad anchor, raw HTML and math in one scan. Verify escaped HTML, rejected network and traversal references, a corrupt image and invalid UTF-8. Recheck edited files.
- Verify a blocked save, wrong extension, locked destination, recovery, original preservation, OCF header, XML parsing, cover, spine, nested navigation, image entries and forward and return links.
- Check control geometry at normal size and 720 × 500 device-independent units with a 1440 × 1000 render. Also exercise a shorter initial view. This is a rendering test, not a physical display measurement.

Add `-Evidence .\proof-output` to write UI renders and `Tides.epub` into a dedicated folder. Use an empty destination. Existing evidence with matching names will be replaced.

## Independent release checks

Test environment for 0.1.0 was Windows 11 x64, build 22631, Windows PowerShell 5.1 and .NET Framework 4.8.1. The main window was opened and closed on an isolated Windows desktop. The GUI tests above use off-screen rendering. No macOS or physical e-reader testing was performed.

The following separate checks use external tools. They are optional and are not part of the runtime or the one-command verifier.

1. Run EPUBCheck on the generated Tides.epub. EPUBCheck 5.4.0 reported zero errors and warnings.
2. Open the book with MuPDF. Verify the cover, three main contents entries, three subsection entries and both illustrations. The first chapter link must resolve to chapter two and the return link to chapter one. MuPDF via PyMuPDF 2.3 rendered the pages and resolved both destinations.
3. Load the archive in epub.js 0.3.93. Follow the first contents entry, click the link to the southern chart, confirm the second beacon and click Return. Open the last chapter from the contents. These steps passed in headless Edge with scripted book content disabled. The browser logged sandbox and unload-policy messages during frame navigation.
4. For manual Windows review, drag files from Explorer, check focus with Tab, use Ctrl+O, F5 and Ctrl+S, cancel once and retry. Compare the proof and the saved file in your preferred reader. Expect the reader to repaginate.
