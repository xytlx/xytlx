# Desktop verification

LXColorChanter 0.1.0 · 2026-12-27

| Operating system | Browser | Offline studio | Unpacked MV3 |
| --- | --- | --- | --- |
| Windows 11 (22631) | Chrome 158.0.8127.108 | Passed | Passed |
| Windows 11 (22631) | Edge 159.0.4402.78 | Passed | Passed |
| macOS | Chrome and Edge | Untested | Untested |

The checks used Node.js 24.22.3, Playwright 1.62.1, optional axe-core 4.10.3 and synthetic inputs. The screenshot in this repository shows a real offline session. No personal browser profile or live account was used.

## Reproduce

Extract the source archive and run from its top folder. Node.js 20 or newer is sufficient for the build and core suite. The browser checks require a resolvable Playwright module and installed desktop Chrome and Edge with the CDP Extensions domain. Browser policies may block debugging or unpacked extensions.

```text
node build.cjs
node --test tests/core.cjs
node tests/browser.cjs "<absolute path to LXColorChanter.html>" chrome
node tests/browser.cjs "<absolute path to LXColorChanter.html>" msedge
node tests/extension.cjs "<absolute unpacked extension folder>" chrome
node tests/extension.cjs "<absolute unpacked extension folder>" msedge
```

Use the folder that directly contains manifest.json. Set the optional environment variable `AXE` to the path of a trusted local axe.min.js to include automated accessibility checks. Set `TEST_HTML` to the standalone file’s absolute path to exercise browser zoom on the file during the extension test. `QA_TEMP` selects an existing parent directory for disposable test profiles. The test uses a new profile each time and leaves that directory in place. Keep these tests separate from daily browser sessions. Set `SHOTS` only to a dedicated output directory to capture or overwrite en.png, zh.png and action.png.

## Evidence and scope

- Eight core tests cover the MIT notices, keyword/number/comment/string tokens in each language, multiline tokens, literal Unicode and whitespace, nested fence lengths, overrides, malformed input and size limits.
- The file test opens a file URL offline in a Chinese-locale context. It checks English first run, switching with keyboard input, state preservation, reload, invalid preference, unavailable storage, sample navigation, expanded view, clipboard failure guidance, installation help, input protection, malformed fences, binary/oversize/valid files and long lines. It downloads an HTML preview containing adversarial literal tags, reopens it as a file and compares the code text. No script or image elements are created from input.
- The extension test loads the unpacked directory over a debugging pipe and triggers the actual toolbar action using the tab target. It intercepts synthetic web pages locally, checks a second tab, compares the original subtree after closing, and clicks the original reply control. It checks pre/code, fences, repeated spaces, explicit line breaks, styles, exclusions, rescan, a protected browser page, recovery and preference fallback. An isolated test document simulates a missing storage API. No site permission is added by the test.
- Desktop reflow checks use widths 960, 1280 and 1440, plus the effective widths of a 1280 window at 125% and 200%. The extension test also requests real 125% and 200% tab zoom, verifies the reported factors and checks the reader and supplied standalone file. Automated axe scans cover both studio languages and the installed reader. Keyboard checks and snapshots complement these scans.

The checks do not establish full accessibility compliance, clipboard behavior under every policy, compatibility with every site or performance on unbounded feeds. No screen reader study or macOS device run was performed.
