# Testing LXVolumeCrocus 0.1.0

## Local results, 2026-12-29

| System | Desktop browser | Checks |
| --- | --- | --- |
| Windows 11, build 22631 | Chrome 159.0.8154.113 | Offline HTML, unpacked MV3 toolbar action, local WAV and WebM playback, keyboard and storage checks passed |
| Windows 11, build 22631 | Edge 159.0.4402.78 | Offline HTML, unpacked MV3 toolbar action, local WAV and WebM playback, keyboard and storage checks passed |
| macOS | No device tested | Unverified |

Tests used temporary headless browser contexts, a Chinese browser locale, synthetic data and offline request interception. The extension ran with its shipped permissions. The browser automation uses an extension debugging switch in a disposable test profile. On Edge it observes an initial idle popup before reopening for the checks because a new profile can dismiss that first popup.

- Five Node tests cover origin normalization, invalid input, bounded rule exchange, cancel-safe merges, changes including zero and fractional restore, and language fallback.
- The extension fixture includes HTML audio and video, a same-origin frame and an open shadow root. It checks a paused muted video, cancellation of a mixed increase and decrease, explicit application, reopening, a newly created player, preserving a 19% track when applying 32% only to new media, restoring 83.4%, replacing a player, JSON exchange, an empty page and separate origins. It checks element properties, without capturing page audio.
- The offline tests check actual playback time, a local WAV input, a malformed file, track removal, sample restoration, a reviewed import, downloaded JSON, English on first use, live changes, reopening, invalid preferences, unavailable storage, command search and no HTTP requests from the page. A separate walkthrough used the same locally generated silent WebM clip in both browsers to check playback, a long filename, 125% CSS zoom, cancellation, invalid site recovery, replacement and deletion.
- Initial English views of the mixer and popup showed no violations in the optional axe checks. Keyboard focus and bilingual renderings were also inspected. No screen-reader certification, system sound measurement or compatibility claim for specific external sites is implied.

## Reproduce

Use Node.js 22 or newer. The browser tests require separately installed Playwright and the corresponding desktop browser with extension debugging available. Set the process temporary directory to a disposable writable location. Test profiles may remain there after the browser exits. Optional `AXE_PATH` points to a trusted local copy of axe.min.js. Run these commands at the source root.

```sh
node build.cjs
node --test tests/core.cjs
node tests/browser.cjs "LXVolumeCrocus.html" chrome
node tests/browser.cjs "LXVolumeCrocus.html" msedge
node tests/extension.cjs "extension" chrome
node tests/extension.cjs "extension" msedge
```

For an archive check, substitute the absolute path to the standalone file and the absolute directory containing the extracted extension manifest. Compare the rebuilt HTML with the delivered file byte for byte. Compare the downloaded files with SHA256SUMS.txt.

## Manual checks

1. Open the HTML offline in a clean browser. Choose a sample, reduce the level and press Apply. Press Play, pause, restore and cancel the increase. Check the retained value. Restore again and confirm.
2. Open a compatible local audio or video clip. Check that it is paused, play it explicitly and change the language. Verify the original filename, position and level. Try a damaged file, remove it and open a working file.
3. Save a preset for a site you control. Export it, clear it, then cancel and redo an import. Switch languages and reload. Check Alt+/ search, Enter to focus and Escape to return.
4. Load the unpacked extension in a temporary profile. Open a web page you control with audio and video. Record the current values. Apply a lower level, save a preset, then add another player. Check that a rescan alone leaves it unchanged. Apply to new media only. Restore the original values and clear the preset. Check mute and playback states throughout.
