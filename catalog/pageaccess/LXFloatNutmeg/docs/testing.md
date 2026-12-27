# Verification for 0.1.0

## Reproduce

Use Node.js 20 or later for the build and core tests. Run these commands from the extracted source directory.

```text
node build.cjs
node --test tests/core.cjs
node tests/browser.cjs "<absolute path to LXFloatNutmeg.html>" chrome
node tests/browser.cjs "<absolute path to LXFloatNutmeg.html>" msedge
node tests/extension.cjs "<absolute path to extracted extension directory>" chrome
node tests/extension.cjs "<absolute path to extracted extension directory>" msedge
```

Browser tests require an existing Playwright installation resolvable by Node and recent desktop browsers supporting CDP Extensions.loadUnpacked and Extensions.triggerAction over a debugging pipe. The extension argument is the folder containing manifest.json. Automation is restricted to a fresh profile for each test. The harness creates a folder under the temporary directory or the optional LX_TEST_ROOT directory. Profiles are left in place. Tests default to headless mode. Set LX_HEADED=1 for a visible test window. Optional LX_AXE points to a local axe-core browser script for accessibility checks. None of those tools ship with the application.

## Local observations

Windows 11 desktop, Node.js 24.22.3, Playwright 1.62.1. Tests used installed browser binaries in isolated headless profiles, with a Chinese browser locale, local files and synthetic pages served by request interception. No external video site, private profile or manual extension installation was used.

| Browser | Portable player | Unpacked MV3 |
| --- | --- | --- |
| Chrome 158.0.8127.108 | Passed native picture-in-picture and playback tests. Full-screen request denied in a test run, recovery verified. | Passed real toolbar action, switching and return |
| Edge 159.0.4402.78 | Passed native picture-in-picture, playback and full-screen entry and exit | Passed real toolbar action, switching and return |

- Seven core cases check language fallback, time and sound formatting, unavailable video states, immediate gesture dispatch, simulated request rejection, permission scope, icon sizes and language parity. A rejected gesture is a unit test, separate from the real browser events.
- The offline suite checks three distinct sample frames, play and pause, source retention, seek, local file input, corrupted media recovery, volume state, picture-in-picture, keyboard focus, installation help and language persistence. It checks the page after blocking storage and inserting an invalid preference. A full-screen refusal requires a visible recovery message. Native picture-in-picture tests require actual entry and exit.
- The extension suite loads the unpacked files via CDP, triggers its toolbar action on a chosen tab and clicks actual picker controls. It checks trusted enter and leave events on two videos, one native window, external exit through the document API, retained paused and playing states, volume changes, same-origin frame playback, cross-origin exclusion, video replacement, missing metadata, disabled video, document policy, empty page, restricted-page badge, recovery and a second untouched tab. Storage write failure is injected only into the test's isolated extension world.
- Both language settings were checked on desktop. Viewport and device scale combinations model 960, 1280 and 1440 pixel displays with 100%, 125% and 200% cases. This is layout emulation. Automated axe checks on the rendered player and picker returned no violations in the tested states. A keyboard walkthrough and an accessibility-tree check supplement the automated results.

## Limits

macOS hardware, assistive technologies, managed browser installations, physical window positioning, the operating system's close button, every codec and third-party player were not tested. A page screenshot shows the browser's in-page state while picture-in-picture is active. The separate system window is outside that capture. No accessibility certification is claimed.

To check a visible session, open a sample, press Play, then select Picture-in-picture. Move the native window and close it. The page should show the video again. For a website, compare the numbered controls to the original players and check that dismissing the picker removes its buttons.
