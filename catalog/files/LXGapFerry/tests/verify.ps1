param([Parameter(Mandatory=$true)][string]$Exe,[string]$Screens)
$ErrorActionPreference = 'Stop'
if (-not [Environment]::Is64BitProcess) { throw 'Use 64-bit Windows PowerShell.' }
$fx = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319'
$binary = (Get-Item -LiteralPath $Exe).FullName
if ($Screens) {
    $Screens = (Get-Item -LiteralPath $Screens).FullName
}
$root = [IO.Directory]::CreateDirectory((Join-Path ([IO.Path]::GetTempPath()) ('GapTest-' + [guid]::NewGuid().ToString('N')))).FullName
$link = Join-Path $root 'trap\loop'
try {
    Copy-Item -LiteralPath $binary -Destination "$root\LXGapFerry.exe"
    [void][IO.Directory]::CreateDirectory("$root\trap")
    New-Item -Path $link -ItemType Junction -Value "$root\trap" | Out-Null
    $refs = @('System.Web.Extensions.dll',"$root\LXGapFerry.exe","$fx\WPF\PresentationCore.dll","$fx\WPF\WindowsBase.dll","$fx\WPF\PresentationFramework.dll","$fx\WPF\UIAutomationTypes.dll",'System.Xaml.dll')
    $options = $refs | ForEach-Object { "/reference:$_" }
    & "$fx\csc.exe" /nologo /platform:x64 /codepage:65001 /target:exe "/out:$root\Checks.exe" @options "$PSScriptRoot\Checks.cs" "$PSScriptRoot\Interface.cs" "$PSScriptRoot\Launch.cs"
    if ($LASTEXITCODE) { throw 'Test build failed.' }
    & "$root\Checks.exe" $root $Screens
    if ($LASTEXITCODE) { throw 'Verification failed.' }
} finally {
    $expected = [IO.Path]::GetFullPath([IO.Path]::GetTempPath()).TrimEnd('\')
    if ([IO.Path]::GetDirectoryName($root) -ne $expected -or
        [IO.Path]::GetFileName($root) -notmatch '^GapTest-[0-9a-f]{32}$' -or
        ([IO.File]::GetAttributes($root) -band [IO.FileAttributes]::ReparsePoint)) {
        throw 'Unexpected test directory.'
    }
    if ([IO.Directory]::Exists($link)) { [IO.Directory]::Delete($link, $false) }
    if ([IO.Directory]::Exists($link)) { throw 'Check junction cleanup.' }
    [IO.Directory]::Delete($root, $true)
}
