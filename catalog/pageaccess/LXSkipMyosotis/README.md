# LXSkipMyosotis

Skip your own list of video ranges and see how much viewing time remains. Choose **Once** to go back and watch a section, or **Every time** for a section you routinely skip. Restore the most recent skip with one click. Video files stay unchanged.

[简体中文](README.zh-CN.md) · [Testing](docs/testing.md) · [Rights](RIGHTS.md)

![A personal skip list and playback timeline](docs/preview.png)

## Start with a local video

1. Double-click **LXSkipMyosotis.html** in a current desktop Chrome or Edge browser. It works offline. Press Play to try the silent sample. The four example ranges are enabled only for that sample.
2. Choose **Open video** for your own file. Type start and end times or pause at each point and use the marker buttons. Select a mode and **Add range**. You can also paste a list in **Edit / import** and choose **Apply list**.
3. Check the timeline, switch **Skipping on**, and play. Select a time in the list to cue it. Use **Restore last skip** to replay the skipped block once. Switch off to stop skipping. Export TXT before leaving.

Use **Alt+/** to find actions in the standalone page. Enter focuses the first match and Esc returns to the previous control. Use Space on the page background for playback. Change language at the top without losing work.

## Control a page video

1. Extract **LXSkipMyosotis-Extension.zip** into its own folder. Visit `chrome://extensions` or `edge://extensions`, enable Developer mode and choose **Load unpacked**. Select the folder containing manifest.json. Managed devices may disallow this.
2. Load a seekable page video. Click the extension icon on that tab. Select the target in the control window if there are multiple videos. Set ranges in the same way as above. Turn skipping on and play **on the page**.
3. Closing the window leaves the applied plan active for that video. Click the extension again to restore or switch off. **Disconnect** clears the live list. Reload the page to remove all injected code. After a page or video change, reconnect from the toolbar.

## Time codes

Use one range per line in a UTF-8 TXT file, up to 64 KiB and 500 ranges. Times are seconds, minutes:seconds or hours:minutes:seconds with up to three decimal places. The end must be after the start and within the video. Leave out the mode for `once`. The format stays the same in both languages.

```text
00:02 00:06 once
4 8 always
12 14 always
```

The first two lines form a single 2–8 second block on the first pass. The three lines save eight seconds altogether. On replay the 4–8 and 12–14 ranges remain. Estimates assume a complete pass from zero at normal speed. Touching endpoints stay separate. Export preserves the separate rules so replay behavior survives a round trip.

**Editing the applied list turns skipping off and resets the once-only history.** Switching off alone retains it. A rejected list leaves the previous plan in place. The list and its history live in memory. TXT saves the applied rules only, excluding drafts, playback history, file names and media.

## Privacy and limits

- No account, service, third-party time database, remote code or uploads. Only an explicit language choice uses local storage. English is the default. If storage is unavailable, switching works for this session.
- The extension uses `activeTab` for the invoked tab and `scripting` to run the bundled player controller in the main document. It does not request access to every website. The page itself can observe its own playhead and may load media when you seek.
- Use only authorized content. Requires a finite, seekable video supported by the browser. Embedded frames, protected streams, live media, browser internal pages and players that prevent seeking are outside scope. No payment or access controls are bypassed. Very short ranges may be missed at high speed, during throttling or under load. Seeking is subject to decoder precision.
- For a fresh start, reload and import your exported list. To remove the extension, disconnect, remove it in the extensions manager and reload affected tabs.

## Source

The source ZIP contains a single project directory. Run `node build.cjs` there to rebuild the self-contained HTML with Node.js 22+ and built-in modules. Run `node --test tests/core.cjs` for the core suite. See [desktop reproduction steps](docs/testing.md) for optional browser checks. No build step or Node installation is needed to use the finished HTML or extension.

MIT © 2026 xytlx.
