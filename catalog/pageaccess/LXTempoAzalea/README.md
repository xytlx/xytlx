# LXTempoAzalea

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Set one video or audio player to an exact speed, hold for a faster passage, and release to return to the speed you were using. For example, set a talk to 1.35×, hold at 2× through a familiar explanation, then resume at 1.35×.

[简体中文](README.zh-CN.md) · [Test details](docs/testing.md) · [License](LICENSE)

![Offline player with a silent sample and a speed dial](docs/preview.png)

## Play a file on your computer

Double-click **LXTempoAzalea.html** in a current desktop Chrome or Edge browser. Press Play to try the 18-second silent sample, or choose **Open file** and pick a local video or audio file. The timeline, volume and full-screen controls work where applicable. Sound controls are disabled for the silent sample. **Load sample** replaces the current playback session. Your files remain untouched.

The HTML file works offline without installation. It controls only the media opened inside that file. Choose **Use on webpages** for an illustrated extension setup guide.

## Adjust a player on a webpage

1. Extract **LXTempoAzalea-Extension.zip** to a folder you will keep. The folder must contain manifest.json directly.
2. Open `chrome://extensions/` or `edge://extensions/`. Turn on **Developer mode**, select **Load unpacked**, then choose that folder. If a managed browser blocks this, use the offline player.
3. Start the desired recording on a regular webpage. Click **LXTempoAzalea** in the toolbar or Extensions menu. Choose the player by type, page order and duration when available. Use **Rescan** if the page loads another player.
4. Click a preset or adjust the rate. The dial reads the player’s actual playbackRate. The extension never starts playback.

## Controls

- Tap **−** or **+** to change by 0.05×. Use arrow keys on the slider for 0.01×, or enter 0.25 to 4.00 with a decimal point and press Enter or **Apply**.
- Pick a temporary speed higher than the current rate. Press and hold **Hold to speed up** with the pointer, or focus it and hold Space or Enter. Release, cancel or move focus away to return. Closing the popup during a hold also requests restoration. There are no global shortcuts.
- Normal adjustments stay on that element after the popup closes. **Restore** returns to the initial rate and pitch for that element, which can differ from 1×. Reopen the toolbar and select the same player to restore it. The snapshot lasts only in the current document. Reloading starts a new session.
- **Keep pitch** requests the browser’s pitch correction where available. The player or browser may override settings or mute audio at extreme rates. The display reports the property, not measured sound output.

## Limits and recovery

Only ordinary HTML audio and video elements in the top document are listed. Embedded frames, shadow trees, protected browser pages and proprietary players can be unavailable. Identified live streams and media objects are disabled. Some streams appear as ordinary recordings. Sites can replace media, change rates or block writes. The tool reports changes without repeatedly forcing settings. Rescan after replacement. If the page prevents restoration, use its own controls. No ad skipping, bypass, extraction, permanent site rules or mobile app control is included.

A file must be decodable by your browser. Try WebM, MP4, WAV or MP3. If decoding fails, the previous file remains loaded. The tool does not transcode or export media.

## Permissions and privacy

| Permission | Purpose |
| --- | --- |
| activeTab | A toolbar invocation grants temporary access to the current tab. |
| scripting | Inject the packaged control code into the main frame’s isolated world for this session. |

The extension uses the current tab ID without a broad tabs permission. No host list, standing content script, background worker or remote code is used. The popup exchanges player kind, position in the list, duration and control state. It does not collect page text, URLs, credentials, media bytes or history. The session stops watching the player when the popup disconnects. Neither edition sends data, uses analytics or needs an account. The webpage itself may still use the network.

Both editions start in English. Click **English** or **简体中文** to switch without reloading. The only local preference is the explicit language choice, saved separately by each edition when browser storage is available. Invalid preferences fall back to English. File names remain unchanged.

## Source and maintenance

Release 0.1.1 is the first version. No runtime libraries or server are required. From the extracted source root, run `node build.cjs` with Node.js 20+ to rebuild LXTempoAzalea.html from the shared controls and original media. Run `node --test tests/core.cjs` with no external packages. Browser checks are documented in [testing.md](docs/testing.md). Compare downloads with SHA256SUMS.txt.

Before updating, restore the player and keep the previous folder. Replace the unpacked files and press Reload on the extension management page. To roll back, restore that folder and reload. To uninstall, remove the extension and close the offline page.

[Rights and compatibility](RIGHTS.md)
