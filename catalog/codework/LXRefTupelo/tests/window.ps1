param([Parameter(Mandatory=$true)][string]$Exe,
      [Parameter(Mandatory=$true)][string]$Sample,
      [Parameter(Mandatory=$true)][string]$Evidence, [string]$Large="")
$ErrorActionPreference='Stop'
if (!(Test-Path -LiteralPath $Exe -PathType Leaf)) { throw 'Missing native application' }
$dir = Join-Path $env:TEMP ([Guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $dir -Force | Out-Null
New-Item -ItemType Directory -Path $Evidence -Force | Out-Null
$compiler = Join-Path $env:WINDIR 'Microsoft.NET/Framework64/v4.0.30319'
Copy-Item -LiteralPath $Exe -Destination "$dir\LXRefTupelo.exe"
$old=$env:LOCALAPPDATA
try {
    $env:LOCALAPPDATA=$dir
    & "$compiler/csc.exe" /nologo /utf8output /codepage:65001 "/lib:$compiler\WPF" /r:UIAutomationProvider.dll,UIAutomationTypes.dll,WindowsBase.dll,PresentationCore.dll,PresentationFramework.dll,System.Xaml.dll "/r:$dir\LXRefTupelo.exe" "/out:$dir\WindowCheck.exe" "$PSScriptRoot\WindowCheck.cs"
    if ($LASTEXITCODE) { throw "Window check did not build" }
    if ($Large) { & "$dir\WindowCheck.exe" $Sample $Evidence $Large }
    else { & "$dir\WindowCheck.exe" $Sample $Evidence }
    if ($LASTEXITCODE) { throw "Window check failed" }
} finally { $env:LOCALAPPDATA=$old }