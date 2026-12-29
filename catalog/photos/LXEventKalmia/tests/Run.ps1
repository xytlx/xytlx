param([string]$Output = "$PSScriptRoot/../out", [string]$Evidence)
$ErrorActionPreference='Stop'
$Output = [IO.Path]::GetFullPath($Output)
$file = Join-Path $Output 'LXEventKalmia.exe'
if (!(Test-Path $file)) { throw "FAIL: missing runnable desktop application" }
$fw = "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319"
$refs = 'PresentationFramework','PresentationCore','WindowsBase' | ForEach-Object { "/r:$fw\WPF\$_.dll" }
& "$fw/csc.exe" /nologo /utf8output /codepage:65001 /target:exe /platform:x64 "/out:$Output/Check.exe" /r:System.Xaml.dll /r:System.Drawing.dll "/r:$file" @refs "$PSScriptRoot\*.cs"
if ($LASTEXITCODE) { throw 'Test compile failed' }
if (!$Evidence) { $Evidence = Join-Path $Output ("test-" + [Guid]::NewGuid().ToString("N")) }
if (Test-Path $Evidence) { throw 'Choose an unused evidence directory' }
& "$Output/Check.exe" ([IO.Path]::GetFullPath($Evidence))
if ($LASTEXITCODE) { throw 'Tests failed' }
