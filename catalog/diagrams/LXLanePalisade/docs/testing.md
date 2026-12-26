# Desktop test record · 0.1.0

Local verification on 2026-12-26 used synthetic orders and expenses, a local file URL and fresh browser contexts. The application has no installation step. Test tools are external to the distribution.

| System | Tool | Result |
| --- | --- | --- |
| Windows 11 | Node.js 24.22.3 | Build and eight core tests passed |
| Windows 11 | Chrome 158.0.8127.108 | Offline interaction and layout suite passed |
| Windows 11 | Edge 159.0.4402.78 | Offline interaction and layout suite passed |
| macOS | Desktop browsers | No machine test performed |

## Reproduce

With Node.js 20+ in the source directory, run the following commands. For the last two commands, use an environment with Playwright available to Node and the named browsers installed. Replace the HTML argument with an absolute path to test a separate copy. Set AXE_PATH to the path of a trusted local axe.min.js to include the accessibility scans.

```sh
node build.cjs
node --test tests/core.cjs
node tests/browser.cjs "LXLanePalisade.html" msedge
node tests/browser.cjs "LXLanePalisade.html" chrome
```

- Core tests cover typed records, JSON fidelity, invalid inputs, flow ordering, missing starts, isolation, unreachable steps, guard checks, dead cycles, terminal boundaries, fork and join arrival counts, merges, blocked paths, the 500-step limit and escaped SVG.
- Playwright 1.62.1 used offline headless contexts with a Chinese browser locale. Tests exercised editing, adding, deleting and restoring steps, lane assignment and reordering, guard repair, missing-start and missing-end suggestions, both routes of both examples, backward preview, keyboard selection, undo and redo.
- Tests downloaded and reopened JSON, imported local text, checked malformed input recovery, parsed exported SVG and verified that no page HTTP requests or uncaught script errors were recorded.
- Language checks included first use, explicit changes during editing and preview, retained preference on reload, invalid preference and inaccessible storage. Desktop layout checks used viewport widths of 960, 1280 and 1440 CSS pixels with document CSS zoom at 100%, 125% and 200%. CSS scaling approximates enlarged content. It does not test native operating system magnification.
- Local axe-core 4.10.3 reported no violations on the initial screen, a branch choice, a finding, the lane dialog, the empty state, an import error and the Chinese workspace in the test runs. This is partial coverage. No screen reader or formal accessibility certification is claimed.

The walkthrough models one chosen path and queued parallel work. It cannot verify real business outcomes, predict timing, or rule out every deadlock. Dense or cyclic layouts can have overlapping lines.
