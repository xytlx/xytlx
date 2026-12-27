# Reproducing the desktop and protocol checks

Version 0.1.0. Tested on Windows 11 Pro x64 (10.0.22631) with Node.js 24.22.3. No assistant account or personal data is required.

| Environment | Evidence |
| --- | --- |
| Google Chrome 158.0.8127.108, Windows | Passed offline file workflow, keyboard, downloads, languages, invalid input, round trip and layout matrix. |
| Microsoft Edge 159.0.4402.78, Windows | Passed the same checks in a separate, temporary context. |
| Node.js 24.22.3, Windows | Five pure data tests and three process tests passed. The example JSON-RPC sequence returned a passed A6 choice and one pending question. |
| macOS, Safari, Node.js 20, third-party assistant clients | Not tested. No compatibility claim from a simulated desktop or protocol run. |

From the extracted source directory, use Node.js 20+ with no runtime dependencies.

```sh
node build.cjs
node --test tests/core.cjs
node --test tests/adapter.cjs
```

The build inlines the shared validator, scripts, messages, styles and artwork. Compare the resulting LXQueryMarigold.html with the standalone file byte for byte. The process tests use newline framing, split UTF-8, initialization, fallback negotiation, ping, discovery, tool calls, malformed JSON and oversized line recovery. The data tests exercise exact matching, changed IDs, versions and options, duplicate JSON keys, missing or extra entries, deferrals and invalid answers.

## Browser runs

For these tests only, make Playwright available to Node and have both named desktop browsers installed. The test machine used Playwright 1.62.1. Replace the placeholder with the absolute file path.

```sh
node tests/browser.cjs "<absolute path to LXQueryMarigold.html>" chrome
node tests/browser.cjs "<absolute path to LXQueryMarigold.html>" msedge
```

The test uses isolated headless contexts with networking disabled, an initial Chinese locale, real controls, synthetic sheets and downloaded files. It checks English first launch, remembered Chinese, invalid preference fallback, storage denial, language changes with a draft, keyboard input, partial export, resuming, editing, custom text, destructive-change prompts and error recovery. It also passes a sheet from a real stdio process through the page and checks the exported reply in another process, then repeats after completing the pending item.

The layout matrix uses 960, 1280 and 1440 desktop widths at a base height of 900, with effective CSS viewport and device density set for 100%, 125% and 200%. This emulates zoom without changing browser settings. At the highest zoom the queue reflows into a compact grid. With AXE_PATH pointing to a local axe-core 4.10.3 script, there were no reported violations on the initial page, Chinese draft, reply review and invalid JSON states in both browsers. This is a scoped automated check plus keyboard and accessibility tree inspection, not a full accessibility certification.

Set MARIGOLD_MAIN to the extracted adapter’s main.cjs to use it instead of the source copy in the process and browser checks. To capture the synthetic desktop scenarios, set MARIGOLD_SHOTS to an existing output folder. The review scenario intentionally changes a version and a prompt in a copy of a partial reply to demonstrate all four outcomes. No real conversations, persistent browser profiles or network services are needed.
