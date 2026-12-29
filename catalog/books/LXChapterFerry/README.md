# LXChapterFerry

**0.1.1**  Updated window colors. Your files and saved preferences keep their existing format.


Turn separate Markdown chapters into one EPUB 3 book on Windows. Arrange the reading order, follow section links in a page proof, and locate missing images, chapters and heading anchors before saving.

[Read in Simplified Chinese](README.zh-CN.md) · [Testing and build instructions](docs/testing.md) · [License](LICENSE)

![English book workspace after exporting a three-chapter manuscript](docs/preview.png)

## Run the portable application

1. From the Releases section of this repository, choose **LXChapterFerry-Windows-x64.zip**. The source archive is for developers. The standalone **LXChapterFerry.exe** is the same application.
2. On 64-bit Windows with .NET Framework 4.8 or later, extract the ZIP to a local folder. Check the download against SHA256SUMS.txt. The application is unsigned. Windows may show a reputation warning.
3. Double-click **LXChapterFerry.exe**. No installer, account or internet connection is needed.

English is the initial interface language. Select **Simplified Chinese** using the second language button in the top bar. You can switch back with **English** without losing the current selection, text or order. Windows controls its own file dialogs.

## Make your first book

1. Drop local UTF-8 `.md` or `.markdown` files onto the window, or click **Add files**. Each file becomes one chapter. The first level-one heading names it, with the filename as a fallback.
2. Edit the book title and optional author. Select a chapter, then use **Up** or **Down**. **Remove** leaves the original file in place. Select a level-two heading to see its page.
3. In **Preflight**, confirm the EPUB language independently of the interface. On a narrow window, use **Checks**. The initial suggestion samples the manuscript. Select a finding to locate its page, fix the file in your editor and press **F5**.
4. Review **Cover** and the page proof. Choose **Export EPUB**, select a local destination and open the saved file in your reader. The app rechecks files at export. Keep a copy of your reading order before closing the window.

Use **Ctrl+O** to add files, **Ctrl+Up/Down** in the chapter list to reorder, **Ctrl+S** to export and **F1** for help.

## Write links that travel with the book

For a chapter containing `## First light`, link to it with `[Read on](next.md#first-light)`. Add the destination file to the list. You can use a relative path to a different selected folder. Same-chapter links such as `[Back](#first-light)` work too. Anchor names lowercase letters, remove punctuation except underscores and hyphens, and replace spaces with hyphens. Repeated headings get `-1`, `-2` and so on. Explicit heading IDs such as `## First light {#dawn}` are supported.

Put PNG or JPEG images beside their chapter or in a subfolder. Write `![Sunrise](images/shore.png)`. Images with matching names in different chapter folders are stored separately. Files are decoded and re-encoded as PNG. Check the result for color, orientation and size.

## Scope and privacy

- The built-in Markdown subset handles hash headings, individual text lines, simple emphasis, inline code, fenced code, quotes, flat bullet lists and inline links and images. Each ordinary source line starts a paragraph. Use simple paths or percent-encode special characters. Reference links, nested formatting, tables, footnotes and extensions are outside this subset.
- Raw HTML is escaped. Formula-like text is flagged with a heuristic and stays literal. The app does not fetch remote resources, execute scripts or follow image paths above a chapter folder. Network drives and reparse points are unsupported. Review local pictures and textual content before sharing.
- The proof approximates a reflowable book. Readers set their own pagination. Long paragraphs can use plain text in the proof. The chapter panel lists up to 80 level-two headings per chapter. The EPUB contents include all nonempty level-two headings.
- Up to 200 chapters, 2 MiB per file, 8 MiB total text, 65,536 characters per line, 40,000 blocks and 12,000 references. Up to 512 images, 16 MiB per file, 16 megapixels, 8,192 pixels per side and 128 MiB of encoded images. The panel shows up to 500 findings.
- Only the interface preference is saved by the application, under the local application data folder in `LXChapterFerry/language`. Closing discards the workspace. Replace the EXE to upgrade or restore an earlier copy. Delete the application folder to uninstall and remove the preference file if desired.

See [Rights and provenance](RIGHTS.md) and [verification steps](docs/testing.md).
