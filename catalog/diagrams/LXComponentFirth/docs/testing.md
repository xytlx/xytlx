# LXComponentFirth 0.1.0 test record

On 2026-12-26 the standalone HTML was opened as a local file with offline, isolated browser contexts and synthetic input. The host was Windows 11 build 22631 with Node.js 24.22.3 and Playwright 1.62.1.

| System | Desktop browser | Result |
| --- | --- | --- |
| Windows 11 | Edge 159.0.4402.78 | Browser suite passed |
| Windows 11 | Chrome 158.0.8127.108 | Browser suite passed |
| macOS | Desktop browsers | Untested |

## Reproduce from the source root

```sh
node build.cjs
node --test tests/core.cjs
node tests/browser.cjs "LXComponentFirth.html" msedge
node tests/browser.cjs "LXComponentFirth.html" chrome
```

The build and seven core tests use only built-in modules. For browser tests, make Playwright resolvable and have the requested browser installed. Substitute an absolute path to test a separate copy. For the optional accessibility scan, set `AXE_PATH` to an existing trusted local axe-core script. The recorded runs used axe-core 4.10.3 without rule exclusions, with no violations reported in the English overview and edited Chinese properties views. This is a limited automated check. Screen readers and human usability trials were outside the test.

## Coverage

- Core checks exercise invalid input, JSON round trips, required and provided endpoints, duplicate names and links, mismatch, direction, multiple providers, deletion and history. Geometry tests check distinct pins, non-overlapping cards, cycles and separate tracks for intersecting vertical ranges. SVG tests include escaped markup.
- Browser tests edit the example, navigate by keyboard, follow a mismatch, undo and redo, build a two-component model from blank, change order, lay it out, recover after deletion and fix a missing reference. They download and reopen JSON, preserve work after invalid input, parse SVG as XML and check for active elements, attributes and resource references. The main scenario checks for page errors and HTTP(S) requests.
- A fresh Chinese-locale context starts in English. Language switching preserves input and selected endpoints. Reload, invalid preferences and blocked local storage are covered. The two languages are exercised at desktop widths 960, 1280 and 1440 CSS pixels. The 125% and 200% checks use equivalent viewport sizes and device scale factors on a 1440 × 900 desktop. These are emulated scale settings. They do not test the operating system's zoom controls.
- The diagram is synthetic. The checks concern the saved model only. No live systems, network discovery, third-party projects or production data were used.
