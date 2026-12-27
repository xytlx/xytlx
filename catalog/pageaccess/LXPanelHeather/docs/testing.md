# Test record · 0.1.0

Tested on 2026-12-28 with Windows 11 23H2 build 22631.4602, Node.js 24.22.3 and Playwright 1.62.1. All desktop browser runs used isolated headless sessions, the installed browser channels and synthetic content. The extension manifest was loaded unchanged. No personal browser profile, live site or real account was used.

| OS | Browser | Local file | MV3 toolbar | Native tab zoom |
| --- | --- | --- | --- | --- |
| Windows 11 | Chrome 158.0.8127.108 | Pass | Pass | Pass |
| Windows 11 | Edge 159.0.4402.78 | Pass | Pass | Pass |
| macOS | Chrome / Edge | Untested | Untested | Untested |

## Checks

- `node --test tests/core.cjs` passed all seven tests. These cover clamping, page and edge keys, right-to-left horizontal scrolling, composition events, modifiers, overflow filtering, language fallback, manifest permissions and icon dimensions.
- `tests/browser.cjs` opened the local file offline with a Chinese browser locale and verified English first use. It switched both ways, reloaded a saved choice, recovered from invalid and unavailable storage, checked focus after Escape, and verified independent offsets, literal text with markup-like characters, local UTF-8 file loading, oversized and malformed files, empty input, confirmation, cancellation and downloaded guide content. The local page made no HTTP requests. The English and Chinese practice screens returned no violations in the local axe-core run. The browser's accessibility tree contained the named controls and headings.
- `tests/extension.cjs` used CDP to load the unpacked directory and trigger a real toolbar popup. It sent keyboard input to the popup and the selected web tab. Intercepted test addresses under `.invalid` supplied a wide horizontal sample inside a vertical area, two more vertical panels, a separate frame, a second tab, and hidden and editable elements. Four eligible panels were numbered in visual order. The test compared scroll offsets at the edges, focus on exit, initial and final page markup, and the untouched tab. It also exercised rescanning, IME event flags, input focus protection, a live language switch, blocked storage, invalid preferences, a covered panel, the tenth target, RTL, an empty document, a restricted browser page and recovery.
- `tests/zoom.cjs` changed the test tab's zoom only in a separate temporary profile. It verified viewport width and horizontal keyboard operation in English and Chinese at 960, 1280 and 1440 desktop widths and 100%, 125% and 200% zoom. The practice tests also exercise equivalent layout widths and CSS zoom. The popup and overlay were tested at standard desktop scale.
- The preview is a real 1440 × 900 screenshot of the local English practice page. The drawing, place names and readings are fictional.

Run the [README commands](../README.md#rebuild-and-test) from the extracted source folder. The tests support a separate HTML path and a separate unpacked extension directory. If running the optional audit, set `AXE_PATH` to a trusted local copy of axe-core. Extension and zoom tests create disposable profile directories under the system temporary directory. No packages are needed by the delivered tool.

Automated checks do not establish full accessibility conformance. A physical screen reader, an OS-level IME session, managed browser policies, live third-party pages and macOS were not tested. Custom widgets and page event handlers can change scrolling behavior.
