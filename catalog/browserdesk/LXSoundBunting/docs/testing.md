# Testing 0.1.0

Local checks on 2026-12-27 used Windows 11, Node.js 24.22.3 and Playwright 1.62.1 with fresh desktop browser profiles in headless mode. The browser locale was zh-CN. HTTP and HTTPS requests from pages were intercepted and blocked. The tests use no website or personal profile.

| Windows desktop channel | Offline HTML | Unpacked MV3 |
| --- | --- | --- |
| Chrome 158.0.8127.108 | Passed | Passed |
| Edge 159.0.4402.78 | Passed | Passed |

The HTML check opened a file URL, started four real synthetic tracks, checked playback time and muted properties, sought, adjusted volume and tested solo and restore. It imported two generated WAV files with matching long names, tried invalid audio, preserved file playback while removing samples, cancelled removal, emptied the list and reloaded samples.

The extension check used the DevTools Protocol to load the unpacked folder, verified the service worker listener, then triggered the toolbar action. Four generated noise sources played in two windows. The test checked the browser's actual tab mute flags and owner identifiers after grouped changes, solo, reopening and restore. A separate test-only extension muted a source and took over a second mute. Neither was released. A restricted internal page had no candidate. A stale audible flag supplied to the guard for that page failed its real tab recheck. Tests also exercised focus, closing before mute and closing before restore. A unit fixture covers rejection by the browser.

Both checks covered first launch in English, switching both ways with work in progress, reopening, invalid local values and blocked preference storage. Keyboard and accessibility-tree assertions were combined with axe-core 4.10.3 on the English and Chinese workspaces. No violations were reported on those scans. Layout checks used 960, 1280 and 1440 CSS pixel widths and additional 125% and 200% CSS zoom cases. This is not certification or a manual screen-reader test. No macOS hardware, managed installations or store distribution were tested. Audio checks verify browser state, not speaker output or perceived loudness.

## Repeat locally

From the source root with Node.js 20+ run the following. The build and unit suite use built-in modules only. The two browser tests need Playwright available to Node, installed desktop channels and browser support for the CDP Extensions domain. The unpacked directory must contain manifest.json. Supply an absolute path to test an external release.

```text
node build.cjs
node --test tests/core.cjs
node tests/browser.cjs LXSoundBunting.html chrome
node tests/browser.cjs LXSoundBunting.html msedge
node tests/extension.cjs extension chrome
node tests/extension.cjs extension msedge
```

Set LX_AXE to a trusted local axe.min.js for the optional scans. LX_SHOTS may point to an existing empty output directory for the three screenshots. The tests keep independent temporary profiles. The extension checks allow low-level test noise in those profiles so that the browser reports audible tabs. They do not change the system volume.
