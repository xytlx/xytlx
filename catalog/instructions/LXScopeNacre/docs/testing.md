# Verification of 0.1.0

On 2026-12-26 the following desktop tests passed with synthetic inputs. The screenshot in this folder is a live Edge view of the built HTML with the built-in English sample.

| OS | Browser / runtime | Evidence |
| --- | --- | --- |
| Windows 11, build 22631 | Edge 159.0.4402.78 | Offline file URL workflow, keyboard, layout, native page zoom and axe checks passed |
| Windows 11, build 22631 | Chrome 158.0.8127.108 | Same workflow and checks passed |
| Windows 11, build 22631 | Node.js 24.22.3 | 11 core tests passed and the HTML build repeated byte for byte |
| macOS | Desktop browsers | No physical Mac verification |

## Reproduce

Use Node.js 20+ in an extracted source folder. No package installation is needed to build or test the core.

```sh
node build.cjs
node --test tests/core.cjs
```

For the UI suite make Playwright available to Node and use an installed Edge or Chrome. The tested Playwright version was 1.62.1. Replace the quoted argument with the absolute path to the HTML you want to verify, or use the relative path shown for a local rebuild.

```sh
node tests/browser.cjs "LXScopeNacre.html" msedge
node tests/browser.cjs "LXScopeNacre.html" chrome
```

For the additional accessibility checks, set `AXE_JS` to a trusted local copy of axe-core before running the suite. The recorded runs used 4.10.3 with its default rules. No violations were reported on the sample chain, comparison, settings, path editor or Chinese truncation view. These checks do not establish full accessibility compliance. The tests use temporary data, isolated profiles and a synthetic download. The app itself never launches a browser or manages profiles.

## Coverage and limits

- The core checks exercise nested roots, current-folder-only mode, a fixed root, missing markers, siblings and repeated basenames. They distinguish project and global blank handling, same-level masking, fallback ordering and excluded paths.
- Byte checks include zero, exact, raised and default limits, CRLF, BOM, partial Chinese and emoji code points, replacement length in the export and empty prefixes. Additional checks reject malformed, duplicate and traversing paths, invalid UTF-8 and oversize reads. Synthetic folder handles record which contents were read.
- Both browsers exercised English startup in a Chinese locale, language changes during edits, a new tab and reload, invalid preferences, blocked storage, visible errors and recovery. Tab-local inputs included angle brackets and inert script-like text. The suite verified a folder selection, fallback changes, byte truncation, the downloaded file, A/B swaps, the unique-source filter, long names, keyboard activation and Escape. There were no page errors or page HTTP requests in the main test context.
- The suite checks desktop widths 960, 1280 and 1440 CSS pixels and equivalent 125% and 200% layouts. It also verifies real page zoom in separate temporary profiles with measured pixel ratios of 1.25 and 2. Dialog boundaries and a truncation workflow are checked at each zoom.
- These are controlled browser tests and a visual walkthrough, not a live client comparison or a user study. No mobile platforms, real project files or real user sessions were used.
