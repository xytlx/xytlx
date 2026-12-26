# Testing LXRoomRibbon 0.1.0

## Rebuild and run

Use Node.js 24 from the root of the extracted source. The build and core tests need only Node.js.

```sh
node build.cjs
node --test tests/core.cjs
```

For the desktop checks make Playwright available to Node through an existing module directory or NODE_PATH. Install the two browser channels separately if needed. Set AXE_PATH to a local axe.min.js file to enable the axe checks. Without that variable the browser tests skip axe. The optional SHOTS variable names an existing directory for screenshots of synthetic data.

```sh
node tests/browser.cjs "<absolute path to LXRoomRibbon.html>" msedge
node tests/browser.cjs "<absolute path to LXRoomRibbon.html>" chrome
```

Replace the quoted placeholder with the actual absolute path. Tests use isolated, offline browser contexts and discard downloaded reports with the context. No real calendars or user profiles are required.

## What to verify

- Check a five-room example with two same-day conflicts. Inspect the second clash with Enter. Its zoomed region and the timeline use the same stripes. Change days, return and switch languages.
- Load multiple synthetic files, confirm range coverage, inspect a possible gap and read the downloaded CSV. Confirm touching endpoints, shifted time zones, DST fall-back labels, cross-midnight bookings, duplicate room names, incomplete input and recovery after invalid dates or oversized batches.
- Test English on the first visit under a Chinese browser locale. Switch to Simplified Chinese, close and reopen the page, return to English, then simulate invalid and unavailable storage. Imported text and selected controls must survive switching.
- Check layout at widths 1440, 1280, 960 and 720 CSS pixels. The 720 by 500 viewport represents the working area of a 1440 by 1000 desktop at 200% zoom. It is a viewport equivalence check.
- The core suite includes an independent minute-by-minute occupancy comparison for 25 generated schedules. It checks recurrence, exception handling, time conversion, revision selection, conservative gaps and CSV quoting.

## Local results

The core suite passed with Node.js 24.22.3. The desktop suite passed on Windows 11 with Playwright 1.62.1 in Edge 159 and Chrome 158. With axe-core 4.10.3 the English and Simplified Chinese example pages and the compact Chinese import view had no reported violations. Automated checks do not establish complete accessibility. No macOS hardware or screen reader was tested.
