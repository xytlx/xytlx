# Build and test 0.1.0

## Rebuild the single file

Extract the source archive. Open a terminal in the folder containing `build.cjs` and use Node.js 24. Run the following commands.

```sh
node build.cjs
node --test tests/core.cjs
```

The build uses only Node built-ins. It reads the SVG and UTF-8 files under `src`, normalizes line endings and writes `LXCaptionBounds.html` in the source root. The generated file is excluded from version control. To compare a rebuild, hash both HTML files with the same SHA-256 utility. The release checksum list also covers the source ZIP.

## Browser tests

Install desktop Chrome and Edge. Make Playwright 1.62.1 and axe-core 4.10.3 available to Node for testing only. For example, run `npm install --prefix .qa --no-save --package-lock=false playwright@1.62.1 axe-core@4.10.3` in the extracted source tree and use these PowerShell commands. If the packages are already available, keep your existing module path.

```powershell
$env:NODE_PATH = (Resolve-Path .qa/node_modules).Path
$html = (Resolve-Path ./LXCaptionBounds.html).Path
node tests/browser.cjs "$html" msedge
node tests/browser.cjs "$html" chrome
```

To test a downloaded file, point `$html` at that file instead. Each run uses a fresh headless browser context with network access disabled and a Chinese browser locale. No personal profile is needed. The smoke tests use generated inputs. They verify actual report downloads and assert that the page makes no HTTP requests. Setting `CAPTION_PROOF` to an existing test directory enables three optional page captures.

## Local verification

| Operating system | Browser | Result |
| --- | --- | --- |
| Windows 11 build 22631 | Edge 159.0.4402.78 | Passed offline |
| Windows 11 build 22631 | Chrome 158.0.8127.108 | Passed offline |
| macOS | Desktop browsers | Untested |

Node.js 24.22.3 ran nine core tests. Both browser runs covered English and Simplified Chinese at 1440 × 1000, 1280 × 850, 960 × 740 and 720 × 500 CSS pixels. The last viewport approximates the space available at 200% zoom on a 1440 × 1000 desktop. No OS zoom setting was changed.

- **Parsing and recovery** cover BOM, line endings, mixed writing systems, separate source lines and cue IDs, malformed timing, empty input, invalid UTF-8, literal markup, missing separators, excessive length, batch limits, pagination and failed replacement.
- **Time checks** cover nested, unsorted, identical and touching intervals. Independent files never share an overlap timeline.
- **Geometry** covers overhang, safe edges, outline, opacity, vertical overflow, explicit breaks, Latin words, CJK and grapheme boundaries. The browser suite compares actual painted pixel extents on a solid background with report bounds after clipping. The allowed tolerance is four pixels per dimension for this fixture.
- **Interaction** covers the sample, file chooser, local PNG and invalid image, missing font, filters, navigation, keyboard actions, translated feedback, visible controls, language retention in another tab, invalid preferences and blocked storage. Both languages passed axe-core checks in the tested states. Automated checks do not establish full accessibility conformance.
- **Report** checks include the files in the batch, each resolution, conflict lines, skipped files and exclusion of sample caption text and picture data.

### Painted bounds on Windows

Both tested browsers produced these dimensions with the supplied synthetic captions. Column two is calculated before clipping. Column three is measured from painted pixels. The test checks a 35-letter unbroken word in both orientations, then wraps it in portrait mode.

| Case | Report in px | Visible pixels |
| --- | --- | --- |
| Mixed text, box and outline | 1139 × 97 | 1140 × 98 |
| Long word in landscape | 2602 × 74 | 1920 × 75 |
| Long word in portrait | 2602 × 74 | 1080 × 75 |
| Character wrapping in portrait | 918 × 244 | 920 × 245 |
| Mixed text, outline only | 1105 × 81 | 1104 × 81 |
| Plain mixed text | 1099 × 75 | 1098 × 75 |
| Unavailable font, system fallback | 1099 × 75 | 1098 × 75 |
| Word wrapping in portrait | 877 × 125 | 877 × 125 |

These measurements depend on the local fonts and browser. Recheck final placement in the actual player or encoder. No third-party video or subtitle samples are needed.
