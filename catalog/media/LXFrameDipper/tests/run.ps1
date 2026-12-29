param([Parameter(Mandatory)][string]$Out)
$ErrorActionPreference='Stop'
$exe=Join-Path $Out LXFrameDipper.exe
if(!(Test-Path $exe)){ throw 'Missing LXFrameDipper.exe. Build first.' }
$net="$env:WINDIR/Microsoft.NET/Framework64/v4.0.30319"
$files=(Get-ChildItem "$PSScriptRoot/*.cs").FullName
& "$net/csc.exe" /nologo /utf8output "/win32manifest:$PSScriptRoot/../src/app.manifest" /codepage:65001 /platform:x64 "/out:$Out/Checks.exe" "/r:$exe" "/lib:$net/WPF" /r:WindowsFormsIntegration.dll,WindowsBase.dll,PresentationCore.dll,PresentationFramework.dll,System.Xaml.dll,System.Drawing.dll,System.Windows.Forms.dll $files
if($LASTEXITCODE){ throw 'Test build failed.' }
& "$Out/Checks.exe" "$Out/run-$([Guid]::NewGuid().ToString('N'))"
if($LASTEXITCODE){ throw 'Checks failed.' }
