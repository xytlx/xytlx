[CmdletBinding()]
param([Parameter(Mandatory=$true)][string]$Exe, [string]$Screens)
$ErrorActionPreference = 'Stop'
if (-not [Environment]::Is64BitProcess) { throw 'Use 64-bit Windows PowerShell.' }
$root = (Resolve-Path -LiteralPath $Exe).Path
$fx = "$env:SystemRoot\Microsoft.NET\Framework64\v4.0.30319"
$tmp = Join-Path ([IO.Path]::GetTempPath()) ("shotmeridian-" + [guid]::NewGuid().ToString("N"))
[void][IO.Directory]::CreateDirectory($tmp)
try {
    $app = Join-Path $tmp 'LXShotMeridian.exe'
    Copy-Item -LiteralPath $root -Destination $app
    if ((Get-FileHash -LiteralPath $root).Hash -ne (Get-FileHash -LiteralPath $app).Hash) { throw 'Copy mismatch' }
    $refs = @("/r:$app","/r:$fx\WPF\PresentationCore.dll","/r:$fx\WPF\PresentationFramework.dll","/r:$fx\WPF\WindowsBase.dll","/r:System.Xaml.dll","/r:System.Drawing.dll")
    & "$fx\csc.exe" /nologo /codepage:65001 /platform:x64 /warnaserror+ "/out:$tmp\Checks.exe" @refs "$PSScriptRoot\Checks.cs"
    if ($LASTEXITCODE) { throw 'Test harness compilation failed.' }
    if ($Screens) {
        $Screens = [IO.Directory]::CreateDirectory($Screens).FullName
    }
    & "$tmp\Checks.exe" $Screens
    if ($LASTEXITCODE) { throw 'Verification failed.' }
} finally {
    $actual = [IO.Path]::GetFullPath($tmp)
    if ((Split-Path -Parent $actual) -eq ([IO.Path]::GetTempPath()).TrimEnd('\') -and (Split-Path -Leaf $actual) -match '^shotmeridian-[0-9a-f]{32}$') {
        Remove-Item -LiteralPath $actual -Recurse -Force
    }
}
