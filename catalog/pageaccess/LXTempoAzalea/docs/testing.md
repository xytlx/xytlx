# Reproducing the desktop checks

Release 0.1.0 was exercised on Windows 11 build 22631, Node.js 24.22.3, desktop Chrome 158.0.8127.108 and desktop Edge 159.0.4402.78. Both browser channels used headless test contexts with the browser locale set to Simplified Chinese. No everyday profile, credentials or external media were used. macOS hardware and real streaming sites were not tested.

## Run

Run from the extracted source root. Node.js 20+ suffices for the build and core tests. For browser tests, provide a resolvable Playwright installation and the named desktop browser with DevTools support for loading unpacked extensions and invoking toolbar actions. Provide an optional local axe-core script via AXE_PATH to repeat the accessibility checks. These tools are test prerequisites only.

```sh
node build.cjs
node --test tests/core.cjs
node tests/browser.cjs LXTempoAzalea.html chrome
node tests/browser.cjs LXTempoAzalea.html msedge
node tests/extension.cjs extension chrome
node tests/extension.cjs extension msedge
```

To verify release files independently, replace the HTML argument with the path of the downloaded HTML and the extension argument with the extracted extension folder. Compare the rebuilt HTML with the SHA-256 listed in SHA256SUMS.txt. The extension harness creates a unique test profile in the system temporary directory and leaves it there. Its debugging flags are for the isolated test process only. Do not use them with your own profile.

## Results and boundaries

- Eight core cases passed. They cover the rate grammar, step limits, exact return, detached elements, rejected or overridden settings, streams, reconnection and permissions.
- The two browser channels opened the standalone file offline. The silent clip played and could be paused and scrubbed. An in-memory WAV loaded and played. A damaged file triggered recovery while preserving the original player. Keyboard, pointer capture, blur, pitch, volume, reset and installation help were exercised.
- English appeared first even with a Chinese browser locale. Both directions, reopening, invalid preferences, unavailable storage and unchanged file names were checked. Layout overflow was checked in both languages at 960, 1280 and 1440 px, with CSS zoom at 100%, 125% and 200%. These are layout simulations. They do not certify OS scaling.
- Both browsers loaded the original MV3 manifest through DevTools. Invoking the toolbar on an intercepted test origin exercised the actual popup and isolated page code. The checks used a silent WAV, an 18-second original WebM, a second tab, a synthetic live stream, a replaced element, a page that overrides the rate, an embedded frame, an empty page and a restricted browser page.
- In the two-player test, the video started at 1.125×. A preset and a nudge set 1.55×. Holding reached 2× and releasing or closing the popup restored 1.55×. Restore returned to 1.125× and the original pitch setting. The separate tab stayed at 1×. A further test changed speed during playback and selected another player during a 3× hold.
- Automated axe-core checks covered the English and Chinese offline views and the English popup. Keyboard interaction and accessible names were checked separately. This is a software walkthrough, not a formal conformance audit, user study or acoustic pitch measurement.
