# LXCitePebble

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


[English](README.md) · [Simplified Chinese](README.zh-CN.md)

Check a list of DOIs or web addresses against an exported bibliography before importing new references. LXCitePebble runs in one local HTML file. It never contacts a registry or edits your library.

![An offline check of five fictional entries, with two matches, two unmatched entries and one entry needing more information](docs/preview.png)

## Open the app

1. Save [LXCitePebble.html](LXCitePebble.html) to a folder on your computer. In a source archive, extract the folder first. If you see source code in a file viewer, use its raw file download.
2. Double-click **LXCitePebble.html** or open it with a desktop browser. No server, installation or sign-in is required. Windows Chrome and Edge were tested. macOS was not tested.
3. Select **Run example**. The two addresses differ only in their version parameters. Expand the matching address to see the source. Choose **Start over** to clear the example.

The first launch is in English. Choose English or Simplified Chinese at the top. Switching keeps your input, filter and open evidence. Only the language preference is saved when browser storage permits. Invalid or unavailable preferences fall back to English on the next open.

## Check your references

1. Export your library as UTF-8. Select **Choose files** or drop the exports together. Selecting another batch replaces the current files after successful parsing. A failed load leaves the previous batch active.
2. Paste one DOI or complete HTTP(S) address per line. Select **Check references** or press Ctrl+Enter (Command+Enter on Mac).
3. Filter results or expand a line to inspect its key and evidence. Use **Export CSV** to save **all** groups, including rows outside the current filter.

| Result | Meaning |
| --- | --- |
| In library | At least one record has the same comparison key. Inspect every match before deciding. |
| Unmatched | No identical key was found among the available identifiers. Other versions, missing fields and changes since export can hide duplicates. |
| Needs info | The input is unrecognized or the exports have no usable identifiers. Check the original record. |

Titles never trigger a match. Blank input lines are skipped. Repeated inputs keep their original line numbers. Source records with no usable identifiers appear separately under **Bibliography**. There is no live browser alert, automatic merge or DOI registration check.

### Input limits and matching

- Up to 20 files, 8 MiB and 20,000 records combined. Up to 5,000 nonblank input lines and 500,000 UTF-16 code units per check.
- CSV accepts comma, semicolon or tab separators, quoted fields and multiline values. Use a header row containing Title, DOI or URL. Include identifiers for meaningful results. Records are numbered from one after the header.
- RIS needs TY and ER boundaries. The reader uses TI or T1 for titles, DO for DOIs and UR for addresses. BibTeX accepts .bib and .bibtex with braced or quoted identifiers. It does not evaluate macros, concatenate values, interpret TeX commands or inherit fields. Re-export as CSV if needed.
- DOI keys ignore a leading DOI label, standard doi.org or dx.doi.org wrappers and ASCII letter case. Resolver paths are percent-decoded once. Version suffixes and punctuation remain significant. This reader recognizes common DOI forms, not every historical identifier.
- Web addresses use the browser’s URL parser. Host names and default ports are normalized. Path case, query values and order, scheme and fragments matter. A resolver link with a query or fragment stays a URL. Redirects are never followed. Use one identifier per field.

### Evidence and privacy

The UTF-8 CSV includes input rows, a source file list, matching evidence and records with no usable identifier. Follow the comparison key to the evidence, then use file order and record number to find the source. The same key shares evidence across repeated inputs. Report headings and status labels follow the current language. Spreadsheet formula-like cells receive a leading apostrophe. Import fields as text and inspect sensitive URLs and titles before sharing.

Reloading clears the workspace. Save the report first. To update, keep a copy of the earlier HTML and open the new file. Reopen the earlier copy to roll back.

## Project files

[Build and testing](docs/testing.md) · [Release notes](CHANGELOG.md) · [Rights](RIGHTS.md) · [MIT license](LICENSE)
