# Testing LXTraceSumac 0.1.0

Windows 11 (10.0.22631), Node.js 24.22.3. The dependency-free tests cover nine core cases and five CLI / real stdio subprocess cases. The web and adapter share the same calculation module. There is no network dependency in normal operation.

From the extracted source root run these commands.

```text
node build.cjs
node --test tests/core.cjs
node --test tests/adapter.cjs
node tests/browser.cjs "<absolute HTML path>" chrome
node tests/browser.cjs "<absolute HTML path>" msedge
```

The browser tests require separately available Playwright and installed desktop channels. Set AXE_PATH to a local axe.min.js to repeat the additional accessibility checks. Set SHOTS to an existing output folder only when new screenshots are wanted. Browser contexts are isolated and offline.

- Core checks cover physical CSV start lines, embedded newlines, escaped quotes, mapping, decimal boundaries, mixed units, ties, missing values, zero IQR, negative values, singleton and constant groups, filtering and 10,000 rows.
- Subprocess checks cover both languages, stdin and stdout, handshake, discovery, ping, live replies before EOF, split UTF-8 input, malformed and oversized packets, invalid tool calls, recovery and source evidence.
- Windows Chrome 158.0.8127.108 and Edge 159.0.4402.78 passed the file URL workflow. The tests covered the default language under a Chinese locale, explicit switching, reload, invalid and blocked storage, keyboard access, import repair, sample replacement cancellation, unit switching, group selection, all three downloads and malformed data. No HTTP requests were observed. The layout checks used 960, 1280 and 1440 CSS pixel windows with CSS zoom at 100%, 125% and 200%. These are simulated scaling checks.
- axe 4.10.3 found zero violations in the English report, inspector, Chinese summary and import error states on each channel. That is limited evidence, not a conformance certification. The manual check is to inspect an outlier and match its group, value, fence and row with the input and exported JSON.

The included data are synthetic. No hosted model, private logs or assistant account was used. No macOS hardware, other browser engines, screen reader, external assistant client, or Node.js 20 installation was tested.
