# LXVolumeCrocus

Remember a preferred volume for each site and apply it to the media you can see in the current tab. Review any increase before it takes effect. A separate offline mixer lets you try levels on local files and prepare portable presets.

[简体中文](README.zh-CN.md) · [Tests](docs/testing.md) · [Rights](RIGHTS.md)

![Offline mixer](docs/preview.png)

## Use on a website

1. Extract **LXVolumeCrocus-Extension.zip** into a folder you can keep. In desktop Chrome or Edge, go to `chrome://extensions` or `edge://extensions`. Enable **Developer mode**, click **Load unpacked** and select the folder containing `manifest.json`. For a source checkout select `extension/`.
2. Visit an ordinary HTTP or HTTPS page and open LXVolumeCrocus from Extensions. Opening scans the current page. Check each player's volume, pause and mute indicators. Drag a row slider and choose **Apply** to change just that player.
3. Set **Preferred volume** near the top. **Save preset** remembers that level without changing playback. **Apply to all** changes the listed players once. The small sliders button in each row copies the current level to the preferred level field. A site without a rule starts with a suggested 35%. Any increase, even during restore, needs confirmation. Cancel leaves the whole batch unchanged.
4. For a new player, reopen the popup or click **Rescan**, check the list, then choose **Apply to new media only** to keep earlier adjustments. New items are marked relative to the first scan of this document. **Restore** and **Restore all** use the values from before the first change for each player in this document. **Manage presets** lets you delete individual sites or clear the list. Deleting a rule leaves the current volume alone.

The extension never presses play, unmutes media, changes system volume or amplifies beyond 100%. It cannot prevent a site's own autoplay or volume changes. Refreshing, replacing a source or leaving a page can end the restore history. A changed preview can require another review. Only reachable HTML audio and video elements, including accessible same-origin frames and open shadow roots, are supported. Cross-origin frames, closed shadow roots, restricted browser pages and Web Audio-only players may be inaccessible.

## Use without installing anything

Double-click **LXVolumeCrocus.html** in a current desktop Chrome or Edge. Select a sample or choose **Open media**. Local files start paused at 25%. Move **Track volume**, choose **Apply**, then play when ready. Select a different track to pause the previous one. **Restore** returns to its initial level. Up to 20 tracks are held in the open view, including three generated noise samples. Remove unused tracks to make space. Files stay unchanged. The optional waveform shows relative peaks from small decodable audio files. Large audio files and video use the timeline. Playback depends on browser codecs.

- Type a site and choose a preferred level, or select **Use track level**. **Test on track** applies the preset level to the selected local player. **Save preset** stores it. Sample sites under **Examples** are previews until saved or added.
- Press **Alt+/** to find an action. Enter focuses it, Escape returns. Use English or 简体中文 in the header. English is the default. Only explicit choices are remembered.
- The offline page cannot control another tab. Its storage is separate from the extension. To transfer presets, export JSON, open the downloaded file as text, paste into **Manage presets** in the extension and choose **Import JSON**. To go the other way, use **Export JSON** in the popup, copy the selected text, save as a UTF-8 JSON file and import in the mixer.

## Privacy and data

The extension requests only [activeTab](https://developer.chrome.com/docs/extensions/develop/concepts/activeTab) and [scripting](https://developer.chrome.com/docs/extensions/reference/api/scripting) for temporary access and targeted local code execution. No background collection, persistent host access, analytics, remote scripts or app network calls. Temporary media identity stays in the isolated page context. Presets and language use local browser storage. If unavailable, changes survive only in the open view. Moving the HTML file, clearing browsing data or removing the extension can reset preferences. Export first.

A preset matches a full HTTP(S) origin including non-default port. Paths, fragments and queries are discarded. Example exchange file:

```json
{"version":1,"rules":[{"site":"https://media.example","volume":32}]}
```

Use 1–200 unique canonical origins and whole percentages from 0 to 100. Import up to 128 KiB. Review the merge before confirming. Matching sites are replaced and other entries retained. The file reveals your saved sites and levels, so review it before sharing.

## Development

No runtime dependencies or server. Run `node build.cjs` with Node.js 22+ to rebuild both views. Run `node --test tests/core.cjs` and follow the [browser test guide](docs/testing.md). Version 0.1.0 is the first release. Keep a preset backup and the prior folder before replacing an unpacked copy. Disable or remove it in the browser's Extensions page.

MIT © 2026 xytlx.
