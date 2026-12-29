# LXFloatNutmeg

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Choose the right video on a crowded page and move it into the browser's floating player. Numbered buttons match each player to its time, volume and location. A separate offline player lets you try this with three original clips or your own local files.

[简体中文](README.zh-CN.md) · Version 0.1.1 · [MIT](LICENSE)

![Offline player with a landscape clip and three video sources](docs/preview.png)

## Watch a website video

1. Extract **LXFloatNutmeg-Extension.zip** to a folder you can keep.
2. Open `chrome://extensions` in Chrome or `edge://extensions` in Edge. Enable **Developer mode**, choose **Load unpacked**, and select the folder containing `manifest.json`.
3. Open a normal video page. Click **LXFloatNutmeg** in the extensions menu, then **Float video** on the desired player or in the list. Pin the extension in the browser for quicker access.

The extension never starts playback. Use the site's play button if the video is paused. **Locate video** scrolls to the player. **Switch video** changes the single native window. **Return to page** exits it. The browser's own close control also updates the picker. Minimize the list with the minus button. Close it with ×, Escape while focused inside it, or the toolbar action. Closing the picker leaves playback and any floating window under browser control. Reloading the page removes the picker.

## Try it without installation

Double-click **LXFloatNutmeg.html** in a desktop browser. Press Play or **Picture-in-picture**, or add local video files by dropping them or choosing **Add local videos**. This page only controls its own players. Changing source pauses the previous clip and returns it from the floating window. Select it again to resume where you stopped. The built-in samples are silent.

With focus outside inputs, P toggles picture-in-picture and the arrow keys seek five seconds. Space plays or pauses when a control does not already have focus. The extension has no default browser shortcut.

## Compatibility and privacy

- Use a recent desktop Chrome or Edge with native video picture-in-picture. Browser policies, disabled players, missing video tracks, unsupported codecs, protected pages, shadow trees and cross-origin frames may prevent access. Open embedded videos at their original site when possible. No site protections are overridden. Window controls vary by browser and operating system.
- The picker scans ordinary video elements and accessible same-origin frames up to eight levels deep while open. A numbered button appears on sufficiently large visible players. For small, clipped or overlapping players, use the list. A video that is replaced gets a fresh number.
- `activeTab` grants temporary access after the toolbar click. `scripting` injects the picker into that tab. `storage` holds only the selected language. There are no permanent host permissions, startup content scripts or background network requests by the extension. The site itself may still use the network. No capture, video downloading, telemetry, account or data upload.
- Both tools default to English and offer Simplified Chinese. They remember explicit language choices separately on this device when storage works. The offline page supports up to 12 added videos per session. Closing it releases that session's media. The original files are untouched.
- Remove the extension from the same management page, then refresh any tabs with the picker open. The HTML file is portable. For updates, keep the previous files until you verify the new version.

## Source and checks

**LXFloatNutmeg-Source.zip** includes the ready-to-open player, the unpacked extension, the original WebM clips, tests and documentation. From the extracted source root, use Node.js 20+ and `node build.cjs` to rebuild the HTML with built-in modules. Run `node --test tests/core.cjs` without extra packages. See [test evidence](docs/testing.md) for both browser suites, their optional tools and coverage limits. No build tool or runtime package is needed for normal use.
