param([Parameter(Mandatory=$true)][string]$Exe, [string]$Evidence)
$ErrorActionPreference='Stop'
if ([Threading.Thread]::CurrentThread.ApartmentState -ne 'STA') { throw 'Use powershell.exe -STA.' }
$source=(Get-Item -LiteralPath $Exe).FullName
$fx=Join-Path $env:windir 'Microsoft.NET\Framework64\v4.0.30319'
$work=Join-Path ([IO.Path]::GetTempPath()) ('LinkTests-'+[Guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $work | Out-Null
try {
    $binary=Join-Path $work 'LXLinkEstuary.exe'
    Copy-Item -LiteralPath $source -Destination $binary
    if ((Get-FileHash -LiteralPath $binary).Hash -ne (Get-FileHash -LiteralPath $source).Hash) { throw 'Copy mismatch' }
    $runner=Join-Path $work 'Checks.exe'
    & "$fx\csc.exe" /nologo /target:winexe /platform:x64 /codepage:65001 /define:GUI "/out:$runner" "/reference:$binary" "/lib:$fx\WPF" /r:WindowsBase.dll,PresentationCore.dll,PresentationFramework.dll,System.Xaml.dll "$PSScriptRoot\Checks.cs" "$PSScriptRoot\Gui.cs" "$PSScriptRoot\Desktop.cs"
    if ($LASTEXITCODE) { throw 'Checks could not compile.' }
    Add-Type -Path "$PSScriptRoot\Desktop.cs"
    $code=[IsolatedDesktop]::Run($runner,$work,$false)
    if (Test-Path -LiteralPath "$work\result.txt") { Get-Content -Encoding UTF8 -LiteralPath "$work\result.txt" }
    if ($Evidence -and (Test-Path -LiteralPath "$work\shots")) {
        New-Item -ItemType Directory -Path $Evidence | Out-Null
        Get-ChildItem -LiteralPath "$work\shots" -Filter '*.png' | Copy-Item -Destination $Evidence
    }
    if ($code -ne 0 -or !(Test-Path -LiteralPath "$work\result.txt")) { throw "Verification failed ($code)." }
} finally {
    $resolved=(Get-Item -LiteralPath $work).FullName
    if ($resolved -eq [IO.Path]::GetFullPath($work) -and (Split-Path $resolved -Leaf) -match '^LinkTests-[a-f0-9]{32}$') {
        if (Test-Path -LiteralPath "$work\Empty\junction") { [IO.Directory]::Delete("$work\Empty\junction") }
        Remove-Item -LiteralPath $resolved -Recurse -Force
    }
}
