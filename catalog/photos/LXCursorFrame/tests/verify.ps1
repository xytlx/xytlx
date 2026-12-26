param([Parameter(Mandatory=$true)][string]$Exe, [string]$Evidence)
$ErrorActionPreference = 'Stop'
if (-not [Environment]::Is64BitProcess) { throw 'Use 64-bit Windows PowerShell.' }
if (-not (Test-Path -LiteralPath $Exe -PathType Leaf)) { throw 'Missing application EXE. Build first.' }
$root = Join-Path ([IO.Path]::GetTempPath()) ('FrameChecks-' + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $root | Out-Null
try {
    $fx = Join-Path $env:windir 'Microsoft.NET\Framework64\v4.0.30319'
    Copy-Item -LiteralPath $Exe -Destination "$root\LXCursorFrame.exe"
    $refs = 'System.dll','System.Core.dll','System.Drawing.dll','System.Windows.Forms.dll','System.Xaml.dll',
            'WPF\PresentationCore.dll','WPF\PresentationFramework.dll','WPF\WindowsBase.dll'
    $argsList = @($refs | ForEach-Object { '/r:' + (Join-Path $fx $_) })
    & "$fx\csc.exe" /nologo /utf8output /codepage:65001 /platform:x64 /target:winexe "/win32manifest:$PSScriptRoot\..\app.manifest" "/out:$root\Checks.exe" "/r:$root\LXCursorFrame.exe" @argsList "$PSScriptRoot\Checks.cs"
    if ($LASTEXITCODE) { throw "Check compilation failed." }
    if (-not ('FrameLab' -as [type])) { Add-Type -Path "$PSScriptRoot\Isolate.cs" }
    $status = [FrameLab]::Run($root)
    if (Test-Path -LiteralPath "$root\report.txt") { Get-Content -LiteralPath "$root\report.txt" -Encoding UTF8 }
    if ($status -ne 0 -or -not (Test-Path -LiteralPath "$root\success")) { throw "Checks failed ($status)." }
    if ($Evidence) {
        [IO.Directory]::CreateDirectory($Evidence) | Out-Null
        foreach ($name in 'en','zh','action','small-en','small-zh','small-ready','small-first') {
            Copy-Item -LiteralPath "$root\$name.png" -Destination $Evidence -Force
        }
    }
    Write-Output 'PASS isolated LXCursorFrame checks'
} finally {
    if ((Split-Path $root -Leaf) -match '^FrameChecks-[0-9a-f]{32}$' -and
        [IO.Path]::GetDirectoryName([IO.Path]::GetFullPath($root)) -eq [IO.Path]::GetTempPath().TrimEnd('\')) {
        for ($n=0; $n -lt 12; $n++) {
            try { Remove-Item -LiteralPath $root -Recurse -Force; break }
            catch { if ($n -eq 11) { Write-Warning "Test folder is busy." }; Start-Sleep -Milliseconds 180 }
        }
    }
}
