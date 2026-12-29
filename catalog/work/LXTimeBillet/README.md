# LXTimeBillet

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


[Read in Simplified Chinese](README.zh-CN.md) · [Test guide](docs/testing.md) · [MIT license](LICENSE)

Compare planned and actual time on a project, down to each work session. LXTimeBillet 0.1.1 runs offline from one HTML file. Budgets are measured in time. There are no accounts, subscriptions or connections to a task board.

![English interface showing an editable example with five tasks and a project time budget](docs/preview.png)

## Open the app

1. Download **LXTimeBillet.html** from the release assets, or extract **LXTimeBillet-Source.zip** and find the HTML file in the extracted folder. Keep the file in a stable location.
2. Double-click the HTML file. If necessary, use **Open with** and choose a recent desktop Edge or Chrome. No server or installation is needed.
3. The first launch is in English. Select **Simplified Chinese** using the language switch beside **English**. Choose **English** to switch back. The browser remembers an explicit choice when storage is available.

## Record your first session

- Try the editable example, or select **New project**, give it a name and choose **Add task**. Enter the estimated hours and minutes. Use the project title to switch projects.
- Choose the play button on a task. **Pause** stops the clock. Starting another task pauses the current one, even in a different project. The large clock shows the selected task's total. The dial hand marks seconds and the arc shows the share of its budget used.
- The clock counts elapsed wall time, including sleep and time with the page closed. Reopen the same file in the same profile to resume a saved timer. If you forgot to pause, pause now and use the pencil in **Time log** to correct the end. **Add entry** records missed work. Use local dates and times.
- **Difference** is actual minus planned. A positive number means an overrun. The example's intervals are separate from your work. Two work intervals cannot overlap. The running timer is shared across projects in one storage area.

## Export or move your data

**Export CSV** downloads a UTF-8 report for the current project. **Task report** includes every task, including unused ones, and a signed difference in seconds. **Time entries** lists each interval with UTC timestamps, elapsed seconds and a running flag. A running row ends at the instant of export. Names that resemble spreadsheet formulas get a leading apostrophe in the CSV.

**Backup → Download backup** saves every project in a single JSON file. Running time is captured up to download and restored in a paused state. In **Backup**, choose a valid JSON file (up to 8 MB), review its summary and select **Replace projects**. This replaces all current records. Save a separate backup before restoring, deleting, moving the HTML file or changing versions. CSV files are for reporting only.

## Storage and limits

- The app sends no requests. Local records and exported files are unencrypted. Browser storage for local files can vary with path, browser, profile and privacy settings. Clearing site data may erase it. A browser's quota may be smaller than the backup limit.
- Use the same file, browser and profile for coordinated windows. Separate profiles, copies and computers cannot coordinate. During a **Temporary session**, use one window and download a backup before closing or reloading. If the original data cannot be read, download the original for recovery and check the system clock.
- Time is recorded in whole seconds. Subsecond taps can add zero. Correct a changed system clock before editing. During a seasonal clock change a local time may be ambiguous. Check UTC values in the interval report.
- Tested on Windows desktop Edge and Chrome. macOS has not been tested. See [Testing and rebuilding](docs/testing.md) for exact coverage and commands.

## Source

Run `node build.cjs` to regenerate the HTML file using Node.js. The application has no runtime dependencies. See [Rights and provenance](RIGHTS.md) and [Release notes](docs/release.md).
