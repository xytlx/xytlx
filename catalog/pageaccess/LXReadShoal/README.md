# LXReadShoal 0.1.1

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Listen to a selected passage with a local voice, follow the highlighted sentence and jump past code. [简体中文](README.zh-CN.md)

![Reading an original sample in the offline reader](docs/preview.png)

## Start reading

**Offline** — Double-click `LXReadShoal.html` in a desktop browser. Click **Read aloud** for the sample, **Try a selection** for a small practice page, or **Paste text** / **Open file** for your own passage. The file works on its own. It cannot inspect other tabs.

**Web selection** — Extract `LXReadShoal-Extension.zip` into a permanent folder. In Chrome open `chrome://extensions`, or in Edge open `edge://extensions`. Enable Developer mode, click **Load unpacked** and choose the folder containing `manifest.json`. Optionally pin the extension. Select ordinary text in a web page, click LXReadShoal, then click **Read aloud** in the new tab. To remove the extension use the browser's extensions page.

- Click a sentence, the previous/next controls or the scale to move. Click the counter to bring the current sentence into view. The square stops and rewinds. The scale shows sentence position, not time.
- In the reading area use the left/right arrows to move and Space to pause or resume. Tab navigates controls. Escape closes a dialog or stops playback.
- Speed ranges from 0.5× to 2×. Automatic voice matching prefers a local Chinese voice for sentences with Han characters and an English voice otherwise. If there is no match, it uses the first local voice. Choose a voice explicitly for other languages. Pausing or changing speed/voice resumes from the most recent reported word boundary or repeats the current short speech segment.
- Switch **Skip code** to rebuild the list from the start. This filters web code elements and lines in fenced Markdown blocks. Unmarked source, inline Markdown and unusual punctuation can be interpreted as prose. **Export text** requests a UTF-8 download with one displayed sentence per line, named `LXReadShoal.txt`. The browser determines the destination.
- Use English or 简体中文 in the top bar. The interface starts in English even on a Chinese system. Only explicit language choices are remembered locally. Switching language preserves the reading. Reload the sample to try the other sample language.

## Boundaries and privacy

Use a current desktop Chrome or Edge with Web Speech support for audio. Only voices reporting `localService === true` are admitted. With no such voice you can still follow along manually and export. Install an offline system speech voice if available, refresh voices, or reopen the reader. Actual speech and pronunciation depend on the browser and OS. Check the selected voice and local audio output if you hear nothing.

The extension uses **activeTab** for temporary access on a toolbar click and **scripting** to obtain the selected text in the top frame. It has no persistent site access, background page scans or global shortcuts. Use regular HTTP(S) pages. Form controls, editable regions, restricted pages, embedded frames and some viewers are unsupported. Paste permitted text manually instead. The reader takes a snapshot, independent of subsequent page changes. Close the reader tab to end the session.

No account, remote requests, recording or automatic text storage. Text stays in memory except for explicit downloads. Local voice classification is supplied by the browser. Browser history, downloads, language storage and system voice behavior remain under platform control. Failure to save the locale does not block reading. The extension and file can have separate settings.

Use UTF-8 .txt or .md files, up to 60,000 UTF-16 units and 3,000 sentences. Line breaks and punctuation guide segmentation. Long sentences are spoken in parts of up to 180 units. There is no history or recovery after reload. Export before replacing work. This tool provides no microphone, audio export or desktop chat integration.

## Source and verification

`LXReadShoal-Source.zip` contains the source with tests. Node 20+ and built-in modules suffice for `node build.cjs` and `node --test tests/core.cjs`. Run both from the source root. The build inlines the reader resources into the root HTML. See [test evidence and reproduction](docs/testing.md), [rights](RIGHTS.md) and [MIT license](LICENSE).
