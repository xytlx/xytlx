# Offline directory

To use the directory, [download the full collection](https://github.com/xytlx/xytlx/releases/download/v1.1.0/xytlx-Tools-50.zip), extract the ZIP and double-click **Open.html**. The HTML index does not run Windows programs. Choose **How to start** for instructions to open them in File Explorer.

This folder contains the directory source. Each app has a separate source archive in the download. The [catalog](../catalog) links to program guides, source trees and individual downloads.

## Verify a build

Keep the released files intact. Run the following from this source folder using Node.js 20 or newer, with the path to the matching extracted folder that contains Open.html. No package installation is required.

```sh
node build.mjs "/path/to/LX-Tools"
```

The script checks each launch file and preview, rebuilds the directory in memory and compares it to the distributed HTML. Supply a second path to save the matching copy to a new file. The checks do not run the apps or contact a server.

## Verification scope

Windows 11, desktop Edge and Chrome in offline browser contexts. The tests opened all 50 links, checked the 11 task filters, verified the language switch and favorites with and without local storage, and checked keyboard navigation, five window widths and automated accessibility rules. For a Windows app the browser link opens a directory. EXE startup and program tests were checked separately on Windows. This does not certify compatibility with every computer, assistive technology or file. macOS hardware was not tested.

The launcher saves favorites and language locally when storage is available. The Windows start dialog can show the path of the extracted folder so you can copy it. That path is not sent anywhere by the launcher. The optional GitHub link opens the public directory online.
