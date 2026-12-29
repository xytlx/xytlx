# LXSoundBunting

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Find which browser tabs are making sound across windows, silence a selection, and restore just the tabs still muted by this extension. A separate offline player lets you mix your own local files.

[简体中文](README.zh-CN.md) · [Tests](docs/testing.md) · [Rights](RIGHTS.md)

![Offline track mixer with four generated examples](docs/preview.png)

## Control browser tabs

1. Extract **LXSoundBunting-Extension.zip** to a folder you will keep. In a source checkout use the `extension` folder directly.
2. Open `chrome://extensions` or `edge://extensions` on desktop. Enable **Developer mode**, choose **Load unpacked**, and select the folder that contains `manifest.json`.
3. Play audio in one or more normal tabs. Click **LXSoundBunting** in Extensions to open a snapshot. Use **Go to tab** to confirm a source. **Refresh** updates the list.

**Mute** changes one row. For a group, tick the rows and click **Mute selected**. **Solo** keeps one currently audible tab and mutes the other audible tabs shown. It ignores tabs that start later. **Unmute** releases one change. **Restore tabs** releases all listed changes still attributed to this extension, even after reopening the dashboard. It leaves existing and third-party mutes alone.

Windows are numbered per scan. Positions start at 1 on the left. Audio indicators can lag. A tab may move, close or become unavailable. If a change is skipped, refresh and check again. Rechecking and updating are separate browser calls, so avoid changing the same tab concurrently. Restore before disabling, moving or removing the extension. If browser attribution is lost, use the browser's own audio controls.

## Try local audio

Double-click **LXSoundBunting.html** in desktop Chrome or Edge. **Play all** starts four generated, non-musical sound textures. Click **Remove samples** to work only with your files. **Add audio** accepts multiple browser-decodable tracks, up to 12 including samples and 32 MiB per file. Try WAV or MP3. Long compressed files can require substantial decoding memory.

Play or pause individual tracks, seek in a waveform, move the faders and solo a track. Toggle its Solo again for the pre-solo mutes. **Restore mix** clears all track mutes and keeps volume and position. Loop is on by default. Removing a local track asks first and leaves the original file intact. Closing the page ends this session. This HTML file cannot inspect or control other tabs.

## Privacy and compatibility

- For current desktop Chrome and Edge with Manifest V3, CSS container queries and Web Audio. Managed browsers may disallow unpacked extensions. No mobile or private browsing support.
- No manifest permissions, site access, keyboard shortcuts, content scripts or background monitoring. The toolbar opens a dashboard. Standard Tabs and Windows methods provide sound flags, positions, mute changes and focus. The dashboard does not read page titles, addresses, history, cookies or page text. No recording, streams, uploads, external services or system volume changes.
- Both interfaces start in English. Pick English or 简体中文 at the top. Only the explicit language choice is stored locally, separately per origin. Unknown values fall back to English. If storage is blocked the choice works on the current page.
- No runtime packages or account. The source ZIP includes both versions. Rebuild the HTML with `node build.cjs` using Node.js 20+ and run `node --test tests/core.cjs`. See [testing](docs/testing.md) for browser checks.

Version 0.1.1 · MIT · Copyright 2026 xytlx
