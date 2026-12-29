# LXCardWeft

**0.1.1**  Updated window colors. Your files and saved preferences keep their existing format.


Check an old phone address book before importing it elsewhere. LXCardWeft compares the original fields with a proposed UTF-8 vCard 3.0 copy, points to the source line of a problem and keeps the original intact.

[Read in Simplified Chinese](README.zh-CN.md) · [Quick start](QuickStart.txt) · [Release notes](CHANGELOG.md)

![English field comparison showing two phone numbers and a generated display name](docs/preview.png)

## Get started

1. On 64-bit Windows with .NET Framework 4.8 or later, download **LXCardWeft-Windows-x64.zip** from the release assets. Choose **Extract All** and double-click **LXCardWeft.exe**. The program is portable and unsigned. Verify the download against the supplied SHA256SUMS.txt before running it.
2. Choose **Open a VCF file** and select one local .vcf file. Choose a contact on the left. Check names, all phone entries, pictures and the source and preview totals. A field marked **Added** comes from the other name field.
3. Choose **Save v3.0 copy** and supply an unused .vcf name. Check the new file in your destination application before a bulk import. To discard the copy, delete only that new file.

The first launch is in English. Use the top-right language controls to switch between English and Simplified Chinese. The selection and imported values stay in place. Ctrl+O opens a file and Ctrl+S saves a valid preview. Tab moves between controls and the arrow keys move through the list.

## When a field needs attention

- **Unreadable names** — verify the original character set. **Default text encoding** affects only fields without a declared charset. Choosing another encoding rereads the file. Confirm the spelling even if decoding succeeds.
- **Blocked contacts** — use **Next issue**. Read the marked field and line number. Correct a duplicate or make a fresh export from the source device, then open it again. A single unresolved field blocks the entire copy.
- **Save failed** — choose a new name in a writable local folder. The program refuses existing files, including the input.

## Conversion rules and limits

- The reader accepts common vCard 2.1 and 3.0 records, continuation lines, quoted-printable text, grouped fields, repeated TEL entries and standard text escapes. Supported encodings include UTF-8, GB2312 via the Windows GBK code page, GBK, GB18030, Big5, ASCII, ISO-8859-1 and Windows-1252.
- Counts exclude BEGIN, VERSION and END. Each phone entry counts separately. A missing formatted name (FN) is assembled from N, with family name first for common Han characters. A lone FN is kept whole in the family component of a new N. Check the proposed order. No phone numbers are invented or deduplicated. The phone check covers syntax, not ownership or reachability.
- Output uses CRLF and folds at 75 UTF-8 bytes. The app rereads the proposed bytes and checks the contact count, field count and serialized result before enabling save. Special properties and vendor extensions may have different meanings in other importers.
- Only inline Base64 JPEG and PNG photos are accepted. The app checks structure, dimensions and local decoding, then preserves the image payload. A successful check cannot prove every pixel is intact. External pictures, entity declarations, nested agents, keys, sounds and logos block export. Ordinary URL text stays inert.
- Use a local fixed or removable drive, without links or network paths. Both files are limited to 16 MiB. Limits include 5,000 contacts, 512 input properties per contact, 60,000 logical lines, 350,000 line breaks, 64 KiB per encoded text value, 1,024 characters per name and 4 MiB of Base64 per picture. Images may be at most 4,096 pixels on either side and 8 million pixels in total. Some valid but uncommon parameter formats and phone labels can require re-export.

## Privacy and removal

No account, uploads, analytics or online services. The app keeps contact data in memory during review. Saving writes a temporary file in the destination folder and renames it to the new file. Protect the copy as carefully as the original. After a language choice the app stores only that setting in `%LOCALAPPDATA%\LXCardWeft\language.txt`. If storage fails, switching still works for this session. To remove the app, close it, remove the extracted files and optionally delete the preference.

## Build and verify

See the [build and test guide](docs/testing.md). The source archive is for development. The Windows archive contains the application, quick start and license.

[MIT license](LICENSE) · [Rights and provenance](RIGHTS.md)
