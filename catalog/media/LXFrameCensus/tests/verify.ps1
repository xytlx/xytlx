[CmdletBinding()]
param([Parameter(Mandatory=$true)][string]$Exe,[string]$Screens)
$ErrorActionPreference = 'Stop'
if (!(Test-Path -LiteralPath $Exe -PathType Leaf)) {throw 'Expected a built LXFrameCensus executable to test.'}
$compiler = Join-Path $env:windir 'Microsoft.NET\Framework64\v4.0.30319'
$work = Join-Path ([IO.Path]::GetTempPath()) ('Census-' + [Guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $work | Out-Null
try {
    $copy = Join-Path $work 'LXFrameCensus.exe'
    Copy-Item -LiteralPath $Exe -Destination $copy
    $refs = @('PresentationCore','PresentationFramework','WindowsBase') | ForEach-Object {"/r:$compiler\WPF\$_.dll"}
    & "$compiler\csc.exe" /nologo /platform:x64 /target:winexe /codepage:65001 /warnaserror "/out:$work\Check.exe" "/r:$copy" /r:System.Xaml.dll /r:System.Drawing.dll @refs "$PSScriptRoot\Checks.cs"
    if ($LASTEXITCODE) {throw 'Could not build the checks.'}
    Add-Type -Path "$PSScriptRoot\Isolate.cs"
    $code = [PrivateRun]::Run($work)
    if (Test-Path "$work\result.txt") {Get-Content "$work\result.txt" -Encoding UTF8}
    if ($code -ne 0) {throw "Checks failed ($code)."}
    if ($Screens) {
        [IO.Directory]::CreateDirectory($Screens) | Out-Null
        foreach ($name in 'en','action','zh','compact','compact-zh') {
            Copy-Item -LiteralPath "$work\$name.png" -Destination "$Screens\$name.png"
        }
    }
} finally {
    $target = [IO.Path]::GetFullPath($work)
    if ([IO.Path]::GetDirectoryName($target) -eq [IO.Path]::GetFullPath([IO.Path]::GetTempPath()).TrimEnd('\') -and
        [IO.Path]::GetFileName($target) -match '^Census-[a-f0-9]{32}$') {
        for ($retry=0; $retry -le 60; $retry++) {
            try { Remove-Item -LiteralPath $target -Recurse -Force; break }
            catch {
                if ($retry -eq 60) {throw}
                Start-Sleep -Milliseconds 500
            }
        }
    }
}
