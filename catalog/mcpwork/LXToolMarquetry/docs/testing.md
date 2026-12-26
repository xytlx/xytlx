# Verification for 0.1.0

Tested on Windows 11 build 22631 with Node.js 24.22.3, Playwright 1.62.1 and axe-core 4.10.3. Tests used synthetic JSON and fresh offline browser contexts. No live model, personal profile, external server or client configuration was used.

| Platform | Environment | Evidence |
| --- | --- | --- |
| Windows 11 | Chrome 158.0.8127.108 | Local file conversion, map export and reimport, example and definition recovery, keyboard, bilingual layout and storage checks passed |
| Windows 11 | Edge 159.0.4402.78 | Same offline desktop suite passed |
| Windows 11 | Node.js 24.22.3 | 16 conversion tests and 3 adapter tests passed, including a real child process, protocol negotiation, all three calls, malformed input, recovery and refusal of unknown tools |
| macOS | Desktop browsers | Not tested |

The browser suite checks 960, 1280 and 1440 CSS-pixel viewport widths with 100%, 125% and 200% root CSS zoom in both languages. This simulates scaling. Native browser zoom and OS scaling were not measured. The en, call, zh, error and guide states each returned zero axe violations in both tested browsers. These automated checks and keyboard tests do not establish full accessibility conformance. No screen reader or other client implementation was tested. Node.js 20 is the intended minimum and was not separately tested.

## Replay

In the extracted source directory run the following commands. Building overwrites the local LXToolMarquetry.html from web sources, the icon and the shared adapter core.

```sh
node build.cjs
node --test tests/core.cjs
node --test tests/adapter.cjs
node tests/browser.cjs "LXToolMarquetry.html" chrome
node tests/browser.cjs "LXToolMarquetry.html" msedge
```

For an independent release check, substitute the absolute path of the distributed HTML. The browser checks need a separately available Playwright module and the two installed desktop channels. Point NODE_PATH to an existing module directory if needed. Set AXE_PATH to the local axe.min.js file to include the five automated audits per channel. Without it, these audits are skipped. SHOTS optionally names an existing directory for three PNGs. ADAPTER_DIR optionally points to the unzipped standalone adapter folder for the process tests.

## Inspect by hand

1. Open the file in a clean desktop browser. The atlas sample should contain six tools. Select row 02 and restore a call. Check that the original space, the ID and the arguments survive.
2. Switch languages while editing. Change the maximum to 18, switch to MCP and inspect shortened names and the strict warning. Save the result and map. Reopen the page and reload the map. Restore the definitions from the saved output.
3. Change a mapped name or a schema value in the converted JSON. Restoration must fail without clearing the input. Correct the data and repeat. Check that an unsupported type cannot be exported as a successful result.
4. Stop the adapter by closing stdin. Close the HTML to discard unsaved work. No service or installation remains.
