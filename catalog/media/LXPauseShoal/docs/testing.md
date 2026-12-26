# Testing LXPauseShoal 0.1.0

## Rebuild and run

Use Node.js 24. The build and core tests have no package dependencies. For the browser suite, make Playwright and axe-core available to Node, for example through NODE_PATH pointing to a separate test installation. Install the desktop browsers you intend to test. AXE_PATH may instead point to a local copy of axe.min.js.

Run these commands from the extracted project directory in PowerShell.

```powershell
node build.cjs
node --test tests/core.cjs
$file = (Resolve-Path ./LXPauseShoal.html).Path
node tests/browser.cjs "$file" msedge
node tests/browser.cjs "$file" chrome
```

To verify a distributed copy, use its absolute path in place of the rebuilt file. The script creates a fresh offline browser context, generates PCM WAV inputs in memory, opens the file directly, records Web Audio scheduling arguments while preserving actual playback and reads the resulting CSV downloads. No test service is required. The headless runs do not verify a physical speaker or the listener's attention.

## Desktop verification

| System | Browser | Evidence |
| --- | --- | --- |
| Windows 11 build 22631 | Chrome 158.0.8127.108 | Offline core flows, keyboard, layout, CSV and accessibility checks passed |
| Windows 11 build 22631 | Edge 159.0.4402.78 | Offline core flows, keyboard, layout, CSV and accessibility checks passed |
| macOS | Desktop browsers | Untested |

The test environment used Node 24.22.3, Playwright 1.62.1 and axe-core 4.10.3. Layout checks include 1440, 1280 and 960 CSS pixels wide plus 720 × 500 CSS pixels, equivalent to a 1440 × 1000 desktop viewport at 200% zoom. The last case uses a resized viewport. Tab and reverse Tab sweeps check focused controls against the fixed header. The suite checks English first use under a Chinese locale, language changes during playback, reopen, invalid settings and unavailable storage. Automated accessibility checks cover both languages and selected WCAG A and AA tags. They cannot establish full accessibility conformance.

The core suite checks boundaries, short frames, threshold equality, non-finite samples, opposing channels, preview bounds, review gating, undo, skip plans, time display, generated data, CSV escaping and the self-contained license and icon. The browser suite also checks interrupted playback, full silence, partial failures, long filenames, duplicate names, pagination and a no-match file.

## Additional local checks

A five-file batch of locally generated 12-second WAV, MP3, M4A, FLAC and OGG clips produced 20 candidate rows per browser. Input bytes were unchanged. A ten-minute synthetic noise and pause WAV produced 120 entries in each browser. The checks exercise these specific encodings. Codec support can vary.

For a separate comparison, a locally synthesized spoken phrase was attenuated to five peak levels and combined with a low noise floor, a breath-like noise envelope and deliberate pauses. The detector and FFmpeg 7.1 silencedetect both received the same 24 kHz mono samples, −42 dBFS threshold and 0.8 second minimum. Each candidate fell within a reference interval to 0.1 ms tolerance.

The table counts 10 ms frames whose unattenuated speech peak exceeded 1% of the phrase peak and whose start was inside a candidate. Lower counts mean less overlap on this fixture.

| Phrase peak (dBFS) | LXPauseShoal | Reference |
| ---: | ---: | ---: |
| −30 | 22 | 25 |
| −36 | 34 | 37 |
| −40 | 181 | 183 |
| −43 | 247 | 247 |
| −48 | 247 | 247 |

Both detectors flagged the entire quiet phrase at the two lowest levels. These are signal-level comparisons on a synthetic fixture. They do not estimate word loss or accuracy on natural speech. Check every candidate and lower the threshold if quiet speech is present. The spoken fixture, comparison tools and audio files are excluded from the distribution.
