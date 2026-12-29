# LXRemindAlder

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Set a time to revisit a web page or several tabs together. See what is due on the toolbar, then open one page at a time when you're ready. Existing tabs stay where you left them.

[简体中文](README.zh-CN.md) · Version 0.1.1 · [Test record](docs/testing.md)

![Offline example list with two outstanding reminders](docs/preview.png)

## Choose a starting point

| File | What to do |
| --- | --- |
| `LXRemindAlder.html` | Double-click in a current desktop browser. Paste a full HTTP or HTTPS URL, pick a future time and select **Set reminder**. **Try example** opens a separate temporary list with fictional links. Return with **My list**. |
| `LXRemindAlder-Extension.zip` | Use this for the toolbar badge and current-window tab selection. Follow the steps below. |
| `LXRemindAlder-Source.zip` | Optional source, tests and rebuild script for developers. |
| `SHA256SUMS.txt` | Compare the SHA-256 of each downloaded file with this list to check file integrity. |

The two apps have independent lists and language settings. Both start in English, even on a Chinese system. Use **English** or **简体中文** in the header. The choice is local. Native browser controls may use your system language.

## Install the unpacked extension once

1. Extract the extension ZIP into a permanent folder. Keep the files together.
2. In desktop Chrome open `chrome://extensions`. In desktop Edge open `edge://extensions`. Turn on **Developer mode** if your device allows it.
3. Click **Load unpacked** and select the folder containing `manifest.json`. Pin LXRemindAlder in the browser's extensions menu to see the badge.
4. Visit a regular web page and click the toolbar icon. The reading list opens in a new tab with the source page ready to review. The original tab stays open.

Use a recent desktop Chrome or Edge with Manifest V3, local storage and Web Locks. Managed browsers can restrict unpacked extensions. The local HTML file also contains a visual setup guide. There is no account, runtime installer or online service.

## Daily use

- Check the title and full address. Remove private details, including search terms, access links or fragments. **Choose tabs** shows eligible pages in this window. Tick only those you want. To clean one URL, use **Single page** and edit it first.
- Set a local date and time, or choose a shortcut. **In 15 min** rounds up to the next minute. **Next hour** selects the next whole hour. Confirm once to save the selection. A duplicate pending URL at the same time blocks the whole batch. Deselect duplicates or choose another time.
- **Today** includes overdue pages and the rest of today. **Later** starts tomorrow. The large count and toolbar badge include only due, unfinished entries. Click a title to visit one site in a new tab. Mark it done separately with the check mark.
- Use the alarm icon to add an hour to the scheduled time or to now if already due. Use the pencil to edit a pending entry, the bin to delete with confirmation and **Done** to restore a completed entry. Restoring an overdue page makes it due again.
- **Export calendar** downloads all unfinished reminders as an `.ics` snapshot, including overdue ones. It contains full URLs, titles and UTC times. Import into a trusted calendar. Each five-minute event requests an alert at its start. Calendar settings decide delivery. Later changes do not sync. A calendar service may upload imported data.

## Scope and privacy

The extension requires exactly three permissions.

| Permission | Reason |
| --- | --- |
| `tabs` | Read titles and addresses for a user-selected group in the same window. Temporary access to one active page cannot enumerate the other titles and URLs. The browser grants broader tab metadata access. The app reads the source after a toolbar action and lists this window only on **Choose tabs**. |
| `storage` | Keep confirmed records and explicit language preference in this browser profile. |
| `alarms` | Wake the extension to recalculate the due count and schedule the next deadline. |

No host permissions, page injection, background scans of tabs, notifications, analytics, remote scripts or automatic visits. Choosing a real title contacts the destination in your browser. Private browsing, local files, browser pages, extension stores and addresses with embedded login credentials are excluded. Wait for loading pages to finish. If a page is skipped, try a clean public URL. Titles are limited to 512 characters and URLs to 4,096. Each list holds 500 entries including completed ones.

Each record has a title, URL, absolute due time, completion flag and random ID. The database is local, unencrypted and separate from browsing history. Times display in your current time zone. Delays are possible after sleep or while the browser is closed. The extension rebuilds the next alarm and counts missed deadlines when it starts again. An exclamation mark on the badge signals a refresh problem. Check available storage and reopen. There is no exact delivery guarantee or operating system push.

The HTML file checks times while open. File storage varies by browser and file location. Use the same profile and path. If storage fails, a warning appears and changes remain in this page only. Export before closing. Removing the extension, clearing storage or moving files can make records unavailable. Export first. To stop the extension, disable it on the extensions page. Keep the original folder to re-enable it. This is the first version. Calendar export is for reading in a calendar, not for restoring the app.

## Rebuild and test

From the extracted source root, run `node build.cjs` with Node.js 20+ to rebuild the identical standalone file using built-in modules. Run `node --test tests/core.cjs` for the dependency-free suite. The browser tests require a separately available Playwright and installed browsers. See [the test guide](docs/testing.md) for commands, platform coverage and limitations.

[MIT license](LICENSE) · [Rights and compatibility](RIGHTS.md)
