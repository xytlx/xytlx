# LXVoiceCalyx 0.1.0

[简体中文](README.zh-CN.md) · [Project directory](https://github.com/xytlx/xytlx/tree/main/catalog/media/LXVoiceCalyx)

Transcribe a local recording, click any phrase to replay it, edit the timing and copy the transcript into an editor. This independent Windows app uses whisper.cpp on your CPU.

## Get started

1. Extract **LXVoiceCalyx-Windows-x64.zip** into a private, writable local folder. Keep the engine folder intact. Run **LXVoiceCalyx.exe**. The build is unsigned. Verify the published checksums before opening. The source archive is for developers.
2. Supply one of the following multilingual models. Download on another computer if needed. Choose **Select model** to verify and use the file, or put it next to the app under its original name and reopen. The app checks SHA-256 before inference. No downloads run inside the app.

| Model | SHA-256 |
|---|---|
| [Small Q5 · 190 MB](https://huggingface.co/ggerganov/whisper.cpp/resolve/5359861c739e955e79d9a303bcbc70fb988958b1/ggml-small-q5_1.bin) | `ae85e4a935d7a567bd102fe55afc16bb595bdb618e11b2fc7591bc08120411bb` |
| [Base · 148 MB](https://huggingface.co/ggerganov/whisper.cpp/resolve/5359861c739e955e79d9a303bcbc70fb988958b1/ggml-base.bin) | `60ed5bc3dd14eea856493d334349b405782ddcaf0028d4b5df4088345fba2efe` |

3. Open or drop one WAV, MP3, M4A or FLAC recording. Decoding depends on Windows Media Foundation. For short clips, choose English or Mandarin. Click **Transcribe**. To dictate, use **Record** with permission, choose a new WAV name, then **Stop & transcribe**. Wait for saving to finish before closing. Capture stays in memory until stopped. If the file cannot be written, choose **Save recording** and try a new local filename before closing.
4. Select a phrase or click the waveform. Zoom in around the playhead to seek precisely. Type a correction, adjust start and end in `hh:mm:ss.fff`, then apply. Valid changes also apply when you navigate. Reset discards pending edits. Place the text cursor between words to split. A playhead inside the phrase sets the boundary. Otherwise the time is proportional to the text position. Merge joins the next phrase. Undo holds up to 100 operations in memory.
5. Copy text or export UTF-8 TXT, SRT or WebVTT. Choose a matching extension. **Save draft** stores text, times and a fingerprint of the decoded audio in a local .lxc file. Open the same audio before loading it with **Open draft**. This also accepts simple UTF-8 SRT and VTT. Styles, speaker metadata and overlapping cues are unsupported. Multiline cues become a single line.

Ctrl+O opens a recording. Ctrl+Space plays or pauses. F4 replays a phrase. Alt+Up/Down moves between phrases. Ctrl+F searches, Enter and Shift+Enter step between matches. Ctrl+Enter applies, Ctrl+S saves a draft and Esc cancels processing. Use the top language switch for English or Simplified Chinese. It leaves your text untouched.

## Requirements and recovery

Windows 10/11 x64 with .NET Framework 4.8, Windows media components and the [Visual C++ v14 x64 runtime](https://learn.microsoft.com/en-us/cpp/windows/latest-supported-vc-redist). No development tools are needed to run. If recognition fails, check the model, runtime, free space and that all engine files were extracted. On N editions the Media Feature Pack may be necessary. Convert unsupported files to uncompressed PCM WAV. Use a local drive and short filenames.

Audio is decoded to mono 16 kHz. Limit 0.1 seconds to 2 hours. Long files need extra RAM and temporary storage. Keep a backup. If interrupted, re-open your last saved draft. Progress may pause between engine updates. Speech recognition can invent words, mix writing systems or miss timings. Review before use. This version has no speaker separation, automatic backup or IDE integration.

No account or network connection is used by the app. A private local folder is important. Language and model path are stored beside the executable. Delete language.txt and model.path to reset. Temporary WAV and subtitle data under the system temp folder (LXV- followed by a random ID) are removed on orderly exit from inference. A crash can leave copies behind. Recordings and drafts are unencrypted. Windows file history, synced folders and clipboard sync can expose data outside the app. Do not share the working folder. Copy only intended exports.

First release. For future upgrades, extract to a new directory and keep the old version and original audio until drafts have been checked. See RIGHTS.md and THIRD-PARTY.txt for notices. Source builds and checks are documented in docs/testing.md in the source archive.
