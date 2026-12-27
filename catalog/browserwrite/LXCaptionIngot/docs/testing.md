# Reproducing the checks

Version 0.1.0 was exercised on Windows 11, build 22631, with Node.js 24.22.3. Tests used generated images and an isolated, offline note fixture.

| System | Desktop browser | Observations |
| --- | --- | --- |
| Windows 11 | Chrome 158.0.8127.108 | Local HTML, downloads, keyboard, language retention and unpacked MV3 action passed. |
| Windows 11 | Edge 159.0.4402.78 | Local HTML, downloads, keyboard, language retention and unpacked MV3 action passed. |
| macOS | Desktop browsers | No macOS device tested. |

## Rebuild and run

From the extracted source folder, use Node.js 20 or later. The build and core tests have no package dependencies. For browser checks, make Playwright resolvable by Node and have a recent installed browser with CDP extension testing support. Replace the two absolute paths with the actual standalone file and the folder extracted from the extension ZIP.

```text
node build.cjs
node --test tests/core.cjs
node tests/browser.cjs "/absolute/path/LXCaptionIngot.html" chrome
node tests/browser.cjs "/absolute/path/LXCaptionIngot.html" msedge
node tests/extension.cjs "/absolute/path/unpacked-extension" chrome
node tests/extension.cjs "/absolute/path/unpacked-extension" msedge
```

The extension test launches its own temporary profile with extension debugging enabled. Run it only with a trusted extracted package. It waits for the actual action listener and triggers the toolbar action through CDP. No daily profile or live note account is needed.

## Coverage and limits

- Five groups of core assertions cover case-insensitive collisions, Unicode normalization, escaped descriptions, invalid paths, real calendar dates, sequence exhaustion, image headers and ZIP offsets, checksums and UTF-8 paths.
- The file test checks an English first run in a Chinese locale, keyboard sample loading, change of language without data loss, invalid and blocked preference storage, help, deletion cancellation, duplicate file imports, mismatched input, partial batch failure, recovery and the actual downloaded Markdown and PNG entries. The supplied data-transfer events and clipboard write substitute preserve the operating system clipboard. Native OS screenshot capture and clipboard integration were not tested.
- Reflow was checked at desktop widths of 960, 1280 and 1440 CSS pixels and their effective layout widths at 125% and 200%. The extension test also sets real tab zoom to 125% and 200% and verifies the browser scale. An optional local axe-core script supplied via the AXE environment variable reported no violations in the populated English offline view. This limited check does not establish full accessibility compliance.
- Web note tests compare the complete textarea value before and after insertion. They cover caret movement, selected text, length limits, an ordinary single-line field, a changed document, switching tabs, a protected page, ZIP fallback, language synchronization, recovery and absence of form submission. HTTP fixtures are fulfilled inside the test browser. External requests fail the run. Third-party editors, automatic saving by a site and local file support on hosted notes remain site-specific.

For a manual check, open a new local copy and paste an image you can use. Place a conflicting name in the existing list, check the changed number, then extract the ZIP into an empty directory. Open links.md in a Markdown viewer and verify the picture appears. For a web note, check the target site before choosing **Insert into note**.
