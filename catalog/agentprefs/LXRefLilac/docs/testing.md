# Test record for 0.1.0

The following checks ran on Windows 11 with Node.js 24.22.3. The documented runtime floor is Node.js 20. Node.js 20 itself, macOS, Safari, mobile devices and installed third-party assistant clients were not tested.

## Reproduce from the extracted source directory

```sh
node build.cjs
node --test tests/core.cjs
node --test tests/adapter.cjs
node tests/browser.cjs "<absolute path to LXRefLilac.html>" msedge
node tests/browser.cjs "<absolute path to LXRefLilac.html>" chrome
```

Build and server checks use Node built-ins only. The browser checks require both installed desktop browsers and a locally resolvable Playwright package. Set `AXE_PATH` to a local axe-core script to include automated accessibility checks. Set `LX_ADAPTER` to a separately extracted adapter directory to test that copy with the source tests.

## Observed results

| Environment | Checks | Outcome |
| --- | --- | --- |
| Windows 11, Node.js 24.22.3 | Eight resolver cases, including end-to-end attribution of each line, protected fences, traversal rejection, UTF-8 budgets, duplicate policies and cycle traces | Passed |
| Windows 11, independent Node.js processes | Four adapter cases including negotiation, discovery, real responses, malformed, fragmented and oversized input, error recovery, language and help | Passed |
| Windows 11, Edge 159.0.4402.78 | Offline local HTML, Playwright 1.62.1, both languages | Passed |
| Windows 11, Chrome 158.0.8127.108 | Same offline functional suite | Passed |
| Both desktop browsers, axe-core 4.10.3 | English sample, Chinese map, cycle and empty states, default rules | No violations reported on those states |

The two real browsers ran headless with isolated contexts and networking disabled. The suite checks initial English under a Chinese locale, switching while editing, reopening a page in the same context, invalid and disabled storage, keyboard input, the guide, source navigation, repeat policy, nested paths, fenced examples, file creation, importing, conflict protection, repair, cancellation and download bytes. Synthetic input includes HTML-like text and invalid UTF-8. Merged Markdown and map downloads are compared with the common resolver. The JSON-RPC example in each guide was also checked against the server.

Layout checks cover desktop widths 960, 1280 and 1440 at 100%, 125% and 200% in both languages. Zoom is emulated by adjusting the CSS viewport and pixel ratio with desktop metrics. These are not physical display or browser toolbar zoom tests. The English preview shows the 1440 × 900 sample. The screenshot contains no user data. Automated checks cannot establish full accessibility conformance. System file pickers and clipboard permissions can vary by environment.

## Scope

Use a trusted copy of the HTML locally. No server or extension is necessary. The optional adapter is independent and does not configure a host. Tests use synthetic files, isolated temporary browser state and a local process connection. No third-party service, real workspace, network credentials or user profile is needed.
