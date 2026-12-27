# Testing LXReadShoal 0.1.0

## Environment

Tests ran on Windows 11 with Node 24.22.3 and Playwright 1.62.1. Each desktop browser ran headless in a new, isolated profile with networking disabled for the context. The test pages are synthetic. No user account, production site or existing profile is needed.

| Desktop OS | Browser | Standalone file | Unpacked Manifest V3 |
|---|---|---|---|
| Windows 11 | Chrome 158.0.8127.108 | Passed | Passed |
| Windows 11 | Edge 159.0.4402.78 | Passed | Passed |
| macOS | Chrome / Edge | Untested | Untested |

## Evidence

- Seven Node tests cover offline license inclusion, sentence boundaries, fenced blocks, safe speech chunking, input limits, strict voice classification, pause checkpoints, rate and navigation, stale events and voice loss.
- File mode passed English-first startup under a Chinese locale, the selection exercise, both language directions, reopening, invalid preferences, disabled storage, keyboard navigation, error recovery, protected replacement, UTF-8 import, code filtering, plain text handling and exact downloaded lines. Layout checks used 960, 1280 and 1440 desktop widths and equivalent CSS viewport / device scale settings for 125% and 200%.
- Browser tests observed real Web Speech events from voices marked local. English and Chinese playback reached completion. They also exercised a long paragraph, pause/resume and stop. No microphone, audio recording, speaker listening test, volume change or pronunciation assessment was involved. Separate simulations exercise an online-only voice list, interruption, stale callbacks, voice loss and cancellation at page unload.
- The installed extension test uses DevTools Protocol to register the actual unpacked folder, waits for the action listener, then triggers the toolbar action on a specific tab. It checks the passage, filtered code, a partial Chinese selection, an unrelated second tab, no selection, an editable region, a restricted URL, recovery, reload, local speech start and stop. The reader is tested with actual browser zoom of 125% and 200%, including text resizing.
- The file test checks accessible names, keyboard navigation and optionally axe-core. The English, Chinese and manual-only states passed axe-core 4.10.3 without disabled rules. This does not establish full accessibility conformance. No external usability panel or screen reader testing was performed.

## Reproduction

Run from the extracted source folder with Node 20+.

```text
node build.cjs
node --test tests/core.cjs
node tests/browser.cjs "<absolute path to LXReadShoal.html>" chrome
node tests/browser.cjs "<absolute path to LXReadShoal.html>" msedge
node tests/extension.cjs "<absolute path to unpacked extension folder>" chrome
node tests/extension.cjs "<absolute path to unpacked extension folder>" msedge
```

The two browser scripts need a separately available Playwright installation, desktop browser channels supporting the CDP Extensions domain including triggerAction, and working local English and Chinese voices. The extension path contains manifest.json directly. The product itself needs no automation tools. The tests do not clean up profile folders. To choose a disposable parent directory set SHOAL_PROFILES. Set SHOAL_AXE to the absolute path of a trusted axe.min.js to run the optional automated checks.

To check sound manually, open the HTML, choose an installed local voice matching the sample and click Read aloud. Pause on the second sentence, change the speed and resume. Confirm that the highlighted sentence follows the audio. Stop, try another language and compare exported lines with the displayed list.
