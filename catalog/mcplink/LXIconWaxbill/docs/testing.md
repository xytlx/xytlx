# Verification notes for 0.1.0

Local desktop checks ran on 2026-12-29. Node.js 24.22.3 was used for the build and stdio tests. The intended runtime minimum is Node.js 22. That minimum was not separately tested.

| OS | Browser | Result |
| --- | --- | --- |
| Windows 11, build 22631 | Chrome 159.0.8154.113 | Passed the offline desktop flow |
| Windows 11, build 22631 | Edge 159.0.4402.78 | Passed the offline desktop flow |
| macOS | Desktop browsers | Not tested |

Run the [README commands](../README.md#build-and-verify) from the extracted source directory. The test fixtures generate original PNGs. Tests do not need network access.

- Six core tests cover real byte preservation, case and MIME corrections, dimensions, aliases, selection, duplicate handling, malformed data, remote refusal, CRC, decompression limits, filter values, palette references, metadata notices, animation and item limits.
- Three stdio tests spawn a separate Node process, exercise initialize, tools/list, tools/call, ping, invalid JSON and methods, a message over 2 MiB, recovery, bilingual diagnostics and multi-tool selection. Set WAXBILL_MAIN to the absolute extracted main.cjs path to test an independent copy.
- Playwright 1.62.1 launched isolated installed desktop browsers in offline mode. The browser test checks an English first visit under a Chinese locale, both switch directions, reload, blocked storage, invalid preferences, keyboard search with Escape and Enter, PNG selection, one-to-one byte comparison after download, a new size, target pixel width, replacement, server and tool JSON, invalid themes, recovery, reorder, undo, report download and the clipboard fallback. Screens include a 1440 × 900 viewport and narrower desktop windows down to 720 CSS px for reflow checks. Both languages were tested with 125%, 150% and 200% CSS zoom.
- With WAXBILL_AXE pointing to an independently installed axe-core 4.10.3 script, automated scans of the English sample, Chinese resized set and correction report found no violations in those states on either browser. This does not establish full accessibility conformance. Set WAXBILL_SHOTS to an existing output folder to capture the same views.

## Manual replay

1. Double-click the HTML offline. Confirm the sample is marked and the two previews differ. Use Alt+/ to find Export JSON, escape, then repeat and press Enter. Focus should move without exporting.
2. Import a small PNG, change its background and add a smaller copy. Inspect both sizes. Export and re-import. Compare the original data URI against the unmodified file.
3. In the exported JSON change one size to 1X2 and theme to DARK. Re-import, inspect Report, and confirm it records corrected dimensions and theme. Substitute an external URL for src. Confirm the error prevents export and Undo restores the previous set.
4. Run the [stdio example](../adapter/README.md#try-a-real-call). Confirm a measured 16x16 PNG and dark theme. No third-party MCP host was used for display testing.
