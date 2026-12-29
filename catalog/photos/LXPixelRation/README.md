# LXPixelRation

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Fit a batch of still photos into one ZIP file on your computer. Set a byte budget, a minimum long edge and a minimum JPEG quality. Compare the actual encoded copies side by side before saving.

[Read in Simplified Chinese](README.zh-CN.md) · [Tests and measured examples](docs/testing.md) · [Release notes](CHANGELOG.md)

![English workspace showing an illustrated portrait, the output copy and a three-file budget](docs/preview.png)

## Open the app

1. Save **LXPixelRation.html** to a local folder. Keep the .html extension. The source ZIP is for rebuilding the app.
2. Double-click the file. If a text editor opens, use **Open with** and choose a current desktop browser. On macOS, Control-click the file for this menu. No installation, server or account is required.
3. Start with the three built-in illustrations. English is the default. Use **English** or **简体中文** at the top to switch without losing the batch.

Windows 11 desktop Edge and Chrome were tested offline. macOS has not been tested.

## Prepare a ZIP

1. Choose **Add photos** or drop files on the page. Your first import replaces the samples. Further imports append files.
2. Enter the **ZIP limit** in decimal KB or MB. The initial 250 KB means 250,000 bytes for the entire archive, including the ZIP directory. There is no separate per-file limit. Choose **Min. long edge** and **Min. JPEG quality**. Trials run automatically.
3. Inspect the photo marked **Hardest to fit**. It has the largest minimum trial size. Select another row to inspect it. At **1:1**, a pixel of the copy occupies one CSS pixel. Both views show the same region. Click to center, drag, or focus the image and press arrow keys.
4. Choose **Review ZIP** to see exact byte counts, names and format changes. Choose **Download ZIP** and look in your browser's downloads for **LXPixelRation.zip**. Extract it to a new folder. Output names follow the list order, starting with `photo-001`.

If the batch is too large, remove a few rows and export in parts, raise the limit, or deliberately relax a minimum. A source smaller than the requested long edge blocks saving. Remove unreadable files before retrying. **Reset** restores the settings. **Clear** removes the batch from the page. Neither modifies source files.

## What to expect

- Input is limited to 24 still JPEG or PNG files, 160 MB combined. Each file can be up to 32 MB, 24 megapixels and 12,000 pixels per side. Use a smaller batch on memory-constrained computers. Animated files, RAW, HEIC and video are outside scope.
- Limits range from 1 byte to 100 MB, using up to three decimal places in KB or MB. The minimum long edge is 64–12,000 pixels and JPEG quality is 40–95. Quality is an encoder setting. Inspect text, fine detail and skin tones yourself.
- Opaque images become lossy JPEGs. Images with transparent pixels stay PNG. Resizing can lose detail, and an individual copy can grow. The search samples a finite grid, so a different encoder or another combination may fit when this one cannot. Keep a margin if a destination also counts transport overhead.
- The app uses local browser APIs, without uploads, analytics or sync. It draws new pixels, drops source metadata including GPS and replaces filenames. Information visible in the image remains. Only an explicit language choice is stored locally. Browser restrictions or moving the HTML can reset this preference.
- To update, open the new HTML separately. Keep the previous file if you need to roll back. Closing or reloading discards the working batch. Keep your originals.

## Build from source

Extract **LXPixelRation-Source.zip**. From its top-level folder, run the following with Node.js 24.

```sh
node build.cjs
node --test tests/core.cjs
```

The build writes **LXPixelRation.html**. No packages are required for building or core tests. See [desktop browser checks](docs/testing.md) for the optional test tools and reproducible comparison.

[MIT license](LICENSE) · [Rights and data handling](RIGHTS.md)
