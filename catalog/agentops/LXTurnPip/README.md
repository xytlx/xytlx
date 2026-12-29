# LXTurnPip

**0.1.1**  Updated window colors. Your files and saved preferences keep their existing format.


Hear a short local cue when an agent finishes a turn. Set quiet hours, suppress repeats and test a sample without connecting a client. The settings window can stay closed during use.

[简体中文](README.zh-CN.md) · Version 0.1.1 · Windows 11 x64 · [MIT](LICENSE)

![English sound settings and silent simulator](docs/preview.png)

## Start

Extract `LXTurnPip-Windows-x64.zip` and double-click `LXTurnPip.exe`. The standalone EXE also works. It uses Windows .NET Framework 4.8 or later in the 4.x family and the default playback device. No administrator rights, sign-in, downloads, service or installer are required. The binary is unsigned. Check the source and SHA256SUMS.txt before use.

1. Choose **Completion → Simulate** for a silent check. Try **Repeat** to evaluate the second of two immediate completions, or **Unknown** for an unsupported event. These use the current controls and leave live repeat history untouched.
2. **Play cue** plays one 240 ms pulse if permitted. Start at a low volume. The initial level is 35%. Mute, zero volume and quiet hours also block previews. The graph shows a compressed amplitude envelope. The program never changes the system volume.
3. Set local times in HH:mm. Quiet hours start disabled, with 22:00–07:00 prepared. The start is included, the end excluded. An earlier end crosses midnight. Enabled times must differ. The repeat window is 15 seconds by default, adjustable from 0 to 300 seconds. Zero turns off suppression.
4. **Save settings** or Ctrl+S applies changes to future invocations. **Revert** restores the last saved values. Unsaved edits are lost on close. English is the default and fallback. Selecting English or 简体中文 saves just the language immediately. If storage fails, switching still works for the current window.

## Connect manually

Use **Manual setup** for a selectable example. In a client that supports the [Codex notify interface](https://developers.openai.com/codex/config-advanced/#notifications), edit your own `config.toml`. Keep a copy of any previous entry. Use exactly one top-level `notify` before any section headers. Replace the sample with the full path to your executable and use forward slashes.

```toml
notify = ["C:/Tools/LXTurnPip.exe", "--notify"]
```

Restart the client. The host appends one JSON argument and starts one process per event. Only a top-level string `type` equal to `agent-turn-complete` qualifies. This indicates a finished turn, with no guarantee of task success. The app never edits client settings, runs an input command, installs hooks or monitors sessions. Support depends on the host. Long arguments may exceed the Windows command-line limit before the program starts.

To disconnect, remove the added line or restore the previous entry and restart the client. Update the path if moving the EXE. To uninstall, disconnect, close the app and remove the extracted files. Optionally remove its local data.

## Command line

In PowerShell 7.3+ with standard Windows argument passing, run these from the executable folder. Piping captures UTF-8 output from the Windows GUI executable.

```powershell
.\LXTurnPip.exe --lang en --help | Out-String
.\LXTurnPip.exe --dry-run --notify '{"type":"agent-turn-complete","thread-id":"demo","turn-id":"1"}' | Out-String
```

`--lang en` or `--lang zh-CN` overrides the language for one call. `--dry-run` uses a separate repeat file without sound. The JSON argument can also be supplied directly without `--notify`. Never pass real private data for a test. The first word of a result is a stable status code.

| Exit | Meaning |
| --- | --- |
| 0 | Played, simulated, suppressed or ignored. Inspect the status word. |
| 2 | Invalid arguments or JSON. Use one object, distinct top-level keys and string IDs if supplied. Nesting is limited to 32 levels. |
| 3 | Playback failed. Check the Windows output device, wait for the repeat window or try **Play cue**. |
| 4 | Storage or lock failure. Check local write access, close other writers and save again. If a repeat file is damaged, move it aside with all instances closed. |

## Privacy and limits

Offline. Windows process inspection or host logging may expose the JSON argument. LXTurnPip never echoes or stores prompts, replies, working directories or raw identifiers. In `%LOCALAPPDATA%/LXTurnPip` it keeps settings, an explicit language preference, and separate recent and simulation files with their lock files. The repeat key is a SHA-256 digest of the thread and turn IDs. Without a turn ID, the thread forms a group. Without either ID, all such events share one group.

Eligible events reserve their key before audio. A failed attempt can therefore suppress a retry. Each file holds at most 1,024 unexpired keys and UTC times. Expired entries are discarded on the next successful reservation. With full or unavailable storage the handler returns an error and stays silent. A successful playback call cannot detect muted speakers. System clock changes may affect local schedules and expiration.

## Build and test

From a trusted source copy, use Windows PowerShell with the installed Framework compiler. The build accepts an output file with `-Exe`. The tests use a unique temporary profile, isolated synthetic inputs and memory-only audio. See [test coverage](docs/testing.md) and [rights](RIGHTS.md).

```powershell
powershell.exe -NoProfile -NonInteractive -STA -ExecutionPolicy RemoteSigned -File .\build.ps1
powershell.exe -NoProfile -NonInteractive -STA -ExecutionPolicy RemoteSigned -File .\tests\verify.ps1 -Exe .\LXTurnPip.exe
```
