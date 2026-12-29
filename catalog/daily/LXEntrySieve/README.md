# LXEntrySieve

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Preview CSV statements before importing them into a ledger. Compare new entries with existing records, inspect potential duplicates and download a copy of just the entries you select. No account, server or bank connection is required.

[Guide in Simplified Chinese](README.zh-CN.md) · [Testing and rebuilding](docs/testing.md) · [License](LICENSE)

![English preview showing the sample statement, matching entries and transfer pair](docs/preview.png)

## Get started

1. Download **LXEntrySieve.html** from the release assets or save the [standalone HTML](LXEntrySieve.html) using the repository’s download button. Keep the .html extension. The code view itself does not run the app.
2. Double-click the file on Windows or macOS. Open it in a current desktop browser. No installer or network access is required. Windows Edge and Chrome are tested. macOS is unverified.
3. Try the sample. Inspect the two coffee purchases and select both to see a net of **−12.80**. The sample export is named **LXEntrySieve-sample.csv**.
4. Drop one or more files into **New statements**. The first successful addition replaces all sample data. Use **Existing records** for comparison files. Click either drop area to browse.
5. Open **Map columns** for each file. Check Date, Amount and Direction, then review the first mapped result. Resolve ambiguous dates and decimal marks. Changing a mapping clears that file’s selection.
6. Open an entry to compare original fields and related rows. Use **Selected** to check the entire selection across pages and filters. **Export CSV** requests **LXEntrySieve-selected.csv** in your browser’s download location. Original files stay unchanged.

The app starts in English. The top bar switches between English and Simplified Chinese without clearing your work. Only an explicit language choice is saved locally when available. Reloading clears the workspace and restores the sample. To start empty, choose **Clear workspace**.

## How to read the preview

- The summary includes all valid new entries. The bottom line counts only checked entries. **Existing** is read-only. Nothing is automatically merged, deleted or selected.
- **Matches** indicates the same date and signed amount, even across accounts. Separate purchases may match. **Transfers** uses transfer wording or opposite amounts on the same day in different named accounts. The two sides remain separate. **Refunds** uses wording in the mapped description or direction. Each detail view shows up to five related examples.
- With no direction column, amounts keep their sign. Out, Expense and Debit use negative magnitudes. In, Income and Credit reject negative values. Refund and Transfer keep the source sign. You can explicitly treat refunds identified by Direction as inflows. A description alone never changes the amount.
- **Issues** excludes invalid entries from matching, totals and export. Remap columns or remove the file from the workspace and add a corrected copy. An unreadable batch leaves the previous workspace intact.

## Data format and limits

Use UTF-8 files with a header and a comma, semicolon or tab separator. Quote fields containing separators or newlines. Double a quote inside a quoted field. Dates must have a four-digit year and no time. Use year-first dates or choose month/day or day/month for ambiguous inputs.

Use one currency per batch, including files with no currency labels. Multiple distinct mapped currency codes block the batch. There is no conversion. Use plain decimal numbers with up to 24 integer digits and 8 fractional digits. The default decimal mark is a period. Remove grouping separators for best results. Totals use scaled integers without rounding. The batch limit is 20 files, 10 MiB and 10,000 data rows, with up to 80 columns and 8,192 UTF-16 code units per cell.

The UTF-8 CSV copy uses stable English columns `date,amount,direction,description,account,currency,source,record`. The amount is signed, the date is year-first, and record numbers count the header as 1 and skip blank lines. Unmapped columns are omitted. Formula-like text receives a leading apostrophe. Import as text in a spreadsheet to preserve precision and identifiers, and review the destination preview independently. Matching is heuristic. The utility cannot predict another application’s import behavior or provide financial advice.

## Source and updates

**LXEntrySieve-Source.zip** contains the project and tests. **SHA256SUMS.txt** lists the HTML and ZIP digests. Keep a copy of the previous HTML before replacing it. Open that copy to roll back. No ledger migration is needed.

Version 0.1.1 · [Release notes](CHANGELOG.md) · [Rights and privacy](RIGHTS.md)
