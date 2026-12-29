# LXScrollKestrel 0.1.1

**0.1.1**  In the offline page, press **Alt + /** to find a button or field. Enter moves focus without activating it. Esc returns to your work. Keyboard focus is easier to see and the page respects reduced motion.


Tune vertical wheel speed on one web page, pause instantly and try the same settings in an offline reader. Use a slower pace to follow a paragraph or speed up a long page without changing system settings.

[简体中文](README.zh-CN.md) · [Test evidence](docs/testing.md) · [Rights](RIGHTS.md)

![Offline reading track with the wheel speed set to 1.50×](docs/preview.png)

## Choose a starting point

* **Try it offline.** Double-click `LXScrollKestrel.html` in a recent desktop Chrome or Edge. Roll over the reading track or choose **Test scroll**. Choose a short or long article, try the inner scroll area, paste text or open a UTF-8 .txt file up to 100,000 bytes. Only the track is tuned. Use **Back to top** to repeat a comparison.
* **Use it on a web page.** Extract `LXScrollKestrel-Extension.zip` to a permanent folder. In Chrome enter `chrome://extensions` or in Edge enter `edge://extensions`. Enable **Developer mode**, click **Load unpacked** and select the folder that directly contains `manifest.json`. Only load a copy you trust. Managed browsers may block this option.
* **Inspect the source.** Extract `LXScrollKestrel-Source.zip`. Run `node build.cjs` from its project directory to regenerate the single HTML file with Node built-ins. The extension directory works as unpacked. No build tools are needed for either finished product. Compare package hashes with `SHA256SUMS.txt` before use.

## On a web page

1. Open a regular HTTP or HTTPS page. Click LXScrollKestrel in the Extensions menu and select **Enable on this page**.
2. Move the speed slider or reopen the popup for line height and smoothing. The on-page meter shows the latest handled input and requested distance. **Pause** gives control back to the browser. **Resume** restores tuning.
3. The × hides the meter while tuning continues. Select **Show meter** in the popup to get it back. **Turn off** removes the controls and listener. Navigation or reload clears the session. Remove the extension through the browser's extensions page to uninstall.

## Calibration

Speed ranges from 0.25× to 4× in 0.25 steps. A pixel event uses its pixel delta. A line event uses 8–64 pixels per line. A page event uses the active scroll box height. The speed multiplies the result. Smoothing is 0–400 ms and yields to reduced motion. A 2× profile turns 80 pixels into a request for 160 pixels. The actual position can be limited by the edge, layout, snapping or new input.

**Presets** displays a portable code. Select and copy it, paste it into the popup's preset field and click **Apply**. The reverse works too. `SK1/2/24/0` means 2×, 24 px per line and immediate travel. An invalid code leaves the current profile intact. The code contains no article text, URLs or language preference. Preserve a code before leaving a document if you want to reuse the settings.

## Scope and privacy

* `activeTab` gives temporary access when you invoke the toolbar action. `scripting` checks for a session in the isolated main frame and installs the wheel controller only after you enable it. There are no persistent site permissions, background worker, telemetry, network calls or remote resources.
* The controller checks scroll geometry and element types along the wheel path. It does not inspect form values, credentials or reading content. The offline reader only handles text you supply. Closing or reloading discards the app's in-memory text and settings.
* Both surfaces start in English. Choose **简体中文** or **English** at any time. Only the explicit language choice is saved locally when available, separately for the reader and extension. Blocking storage still allows switching during use.
* Only cancellable vertical wheel events in the top document are eligible. Zoom and modifier gestures, horizontal input, form controls, editable areas, embedded frames, internal pages and protected browser surfaces are outside scope. The browser handles events at the outer boundary. Nested scroll areas respect overscroll containment. A site's own gesture handling, virtual lists, closed components or scroll snapping can affect results. Touchscreen swipes and keyboard scrolling remain native.
* Desktop Windows checks are listed in [testing](docs/testing.md). macOS and physical trackpads have not been verified. This first release uses versioned preset codes. To revert, turn off the session or remove the unpacked extension.

[MIT License](LICENSE) © 2026 xytlx
