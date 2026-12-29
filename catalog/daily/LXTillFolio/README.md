# LXTillFolio

**0.1.1**  Updated window colors. Your files and saved preferences keep their existing format.


[English](README.md) · [Simplified Chinese](README.zh-CN.md)

Review a receipt photo line by line on Windows. Select a detected item to
highlight its source, correct names and amounts, and save the checked items
as a CSV. A matching total alone cannot catch a wrong item name.

![Reviewing a highlighted discount on a synthetic receipt](docs/preview.png)

## Start on Windows x64

1. Choose `LXTillFolio-Windows-x64.zip` for version 0.1.1. Check the file
   against `SHA256SUMS.txt` from a trusted source. This build is unsigned.
2. Right-click the ZIP, choose **Extract All**, and open the extracted folder.
   Double-click **LXTillFolio.exe**. It uses the installed .NET Framework 4.8
   or compatible 4.x update. No setup program or account is required.
3. The first launch uses English. Select **Simplified Chinese** using the
   second language button at the top right. Select **English** to switch back.
   Your work stays in place. Only the explicit language preference is stored
   in the application's local settings.

## Review one receipt

- **Open receipt image** accepts an upright local JPG or PNG you own. Keep
  it within 20 MiB, 20 million pixels and 16,000 pixels per side.
- Select **+ Add line** for manual entry. For a draft, select **Read with
  Tesseract** and choose your installed, trusted `tesseract.exe` version 5.
  Review the full path in the prompt. Approving runs that program with your
  user permissions. It receives a PNG stream of the current image. A successful
  scan replaces the current lines. Failed scans preserve your edits.
- The engine needs `eng.traineddata`, `chi_sim.traineddata` or both in the
  adjacent `tessdata` folder. Both are used together when present. No engine,
  model, automatic search or download is included.
- Select an item in the list or click its detected area on the photo.
  Zoom for detail. Add missing rows after the selected one. **Remove** drops
  a row and **Undo** restores the last removal. Check wrapped names and remove
  any headings, payment rows or duplicate totals.
- Use a decimal point and signed amounts, including negative discounts and
  returns where applicable. Enter both quantity and unit price or leave both
  empty. Quantity accepts three decimals. Money accepts two. The product must
  round to the line amount, with midpoint ties rounded away from zero.
- **Confirm line** advances to the next unchecked item. Every row requires
  confirmation, including high-confidence text. Editing a row reopens it.
  Compare **Printed total** with the original and resolve any difference.
- Choose **Save CSV** and a fresh local name. Existing files are never
  overwritten. In a spreadsheet, import as UTF-8 with commas, decimal point,
  and the item column as text. Headers use the selected language. Each row
  contains item, quantity, unit price and amount. No summary row is added.
  Names with formula-like prefixes receive a leading apostrophe.

| Shortcut | Action |
| --- | --- |
| Ctrl+O | Open a photo |
| Ctrl+N | Add a row |
| Enter in a line field or the list | Confirm the current row |
| Ctrl+S | Save checked items |

## Limits and privacy

A scan expects one text block and up to 200 detected text lines. It looks
for a two-decimal amount at the right, with an optional quantity and unit
price. Folds, glare, columns, unclear digits, tax, unfamiliar totals and
nonstandard signs can produce omissions or incorrect joins. Rotate or crop
an upright copy before opening if necessary. Do not infer unreadable prices.

The application works offline, keeps photo and draft in memory and does not
maintain a receipt history. Use a local folder outside cloud sync for private
exports. Windows file dialogs and an independently installed OCR program
operate under their own settings. Close the app and remove its files to
uninstall. Delete the language file in the LXTillFolio folder under Local
AppData to reset the preference. Keep your exported files separately.

## Build and tests

From the source root in 64-bit Windows PowerShell 5.1, run

```powershell
powershell.exe -NoProfile -NonInteractive -STA -ExecutionPolicy Bypass -File .\build.ps1
powershell.exe -NoProfile -NonInteractive -STA -ExecutionPolicy Bypass -File .\tests\verify.ps1 -Exe .\bin\LXTillFolio.exe
```

See [test procedure and timing limits](docs/testing.md), [release notes](docs/release.md),
[quick start](QuickStart.txt), [rights](RIGHTS.md) and [MIT license](LICENSE).
