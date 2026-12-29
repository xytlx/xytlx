# LXAlbumSatchel

**0.1.1**  Updated window colors. Your files and saved preferences keep their existing format.


English · [Simplified Chinese](README.zh-CN.md)

Take a small photo collection to a computer with no internet connection. Arrange local JPEG and PNG files, add titles and export one ZIP. The recipient needs a desktop browser and the extracted files.

![Album editor with a selected landscape, filmstrip and unpacked size](docs/preview.png)

## Install and start

1. On Windows 10 or 11 x64 with .NET Framework 4.8 or later, choose **LXAlbumSatchel-Windows-x64.zip** from the release files. The source ZIP is for building the program.
2. Right-click the portable ZIP, choose **Extract All** and select a writable folder. The build is unsigned. Verify the download before running it.
3. Double-click **LXAlbumSatchel.exe**. No installation, administrator access or account is required. The editor starts in English. Use the top-right buttons for English or Simplified Chinese.

## Make an album

- **Add photos** accepts multiple files. You can also drop local files onto the window. Photos with equal filenames stay separate.
- Select a thumbnail and use **Earlier** or **Later** to move it. **Remove** affects the album only. **Undo** restores the last removal before the next successful import. Album and photo titles are optional.
- Check the **unpacked** total against your limit in MiB. The total includes both sets of images, the viewer and the inventory. Hover over the total for exact bytes. Raise the limit or remove photos if export is disabled.
- Select **Export album ZIP** and choose a new filename. The editor will not overwrite a file. Closing the editor discards the working selection.

## Open on another computer

Copy the ZIP, extract **the entire archive** and open `index.html` in a recent desktop browser. Keep it beside `photos/`, `thumbs/` and `sizes.txt`. Click a photo, use Left and Right to browse and press Escape to return. The viewer works without a server. Its language preference is independent of the editor and depends on browser storage for local files.

## Privacy and limits

- The editor works locally. It does not upload photos, connect to cloud libraries or sync changes. Use a local destination outside synced folders if needed. The only application preference is the language in `%LOCALAPPDATA%\LXAlbumSatchel\language.txt`. Delete it to reset the preference. You can remove the program by deleting its folder.
- The album contains new JPEGs with long edges up to 1920 and 320 pixels. The editor applies standard EXIF orientations, uses white for transparency and leaves smaller images at their original dimensions. Original names, source metadata and original files are excluded. The result is lossy. Keep your originals.
- Share only authorized material. Titles and visible details can still disclose locations. The ZIP has no password or encryption.
- Use still JPEG or PNG files up to 64 MiB, 50 megapixels and 32,000 pixels per side. An album holds up to 500 photos and 384 MiB of processed images. Highly detailed photos may reach that limit sooner. If an import skips files, check access and format or split the album.

See [Quick start](QuickStart.txt), [Build and testing](docs/testing.md), [Release notes](docs/changes.md), [Rights](RIGHTS.md) and the [MIT license](LICENSE).
