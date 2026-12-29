# Release checks for 0.1.0

Tested on 2026-12-29 with Windows 11 (10.0.22631), Node 24.22.3 and Playwright 1.62.1. These were isolated desktop runs with synthetic data and network access disabled in the browser contexts.

| Desktop browser | Local file | MV3 toolbar and HTML import | Bookmarks API fixture |
| --- | --- | --- | --- |
| Chrome 159.0.8154.113 | Passed | Passed | Passed |
| Edge 159.0.4402.78 | Passed | Passed | Passed |

No macOS hardware, native permission prompt, screen reader or live destination was tested. No mobile or store testing was performed.

## Reproduce

Run in a clean source directory with Node 22 or newer. The build and core checks use only built-in modules.

```sh
node build.cjs
node --test tests/core.cjs
```

For browser checks, make Playwright available to Node and install desktop Chrome and Edge that support the CDP Extensions commands. Unzip the extension into its own directory. Run the following commands with the actual paths. The tests use temporary profiles under the system temporary directory and can be run with a dedicated temporary directory. Use trusted project files only.

```sh
node tests/browser.cjs "<absolute path to LXMarkPlectranthus.html>" chrome
node tests/browser.cjs "<absolute path to LXMarkPlectranthus.html>" msedge
node tests/extension.cjs "<absolute unpacked extension directory>" chrome
node tests/extension.cjs "<absolute unpacked extension directory>" msedge
```

- Core tests cover nesting, entity handling, UTF-8 text, limits, credential-bearing URLs, protocol filtering, folder IDs, duplicate names, sorting and the permission declaration.
- File tests cover English startup in a Chinese locale, bilingual switching, reload, invalid preferences, unavailable storage, keyboard operation, Alt+/ and Esc, import, empty folders, duplicate badges, styling, ordering, failed import recovery, portable output and reimport. Opening a link uses an intercepted test URL with no opener. The tests check for unexpected web requests and horizontal overflow, including 150% CSS zoom.
- Extension tests load the unchanged unpacked package, wait for its worker listener, trigger the actual toolbar action and exercise both languages. They check lack of initial access, invalid input, a simulated refusal and HTML import with no grant. A second copy in an isolated temporary profile declares bookmarks as required solely to exercise the actual API without a native prompt. Test code creates synthetic bookmarks inside and outside a folder, checks that the exported shelf excludes siblings and descendants, and compares the bookmark tree before and after. This fixture cannot validate native grant or revocation. It is never installed into a user profile or included as an extension build.
- Additional Chrome checks used an 8 MiB plus one byte input, a 2,500-link list, long mixed-language text and accessibility-tree inspection. The oversized input preserved the selection. No unnamed visible controls were found in the inspected states. These checks do not establish WCAG conformance.

## Manual check

In a disposable browser profile, create a folder with two identically named bookmarks at different paths, a child folder and an unrelated sibling. Load the unpacked package. Open the extension, enter that folder’s address, decline the first prompt and retry with consent. Confirm the two direct links, their ordinal badges, the address display, and the absence of nested links. Check the optional permission in the extension settings after reading. Choose a new color, change order and export. Close the tab, open the downloaded page, check each destination, and import that page again. Confirm the original browser collection is unchanged.
