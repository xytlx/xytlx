[CmdletBinding()]
param([Parameter(Mandatory)][string]$Exe,[string]$OcrExe,[string]$EvidenceDir)
$ErrorActionPreference='Stop'
if (-not [Environment]::Is64BitProcess) { throw 'Use 64-bit Windows PowerShell 5.1.' }
if ($OcrExe -and ($OcrExe -notmatch '^[a-zA-Z]:\\' -or [IO.Path]::GetFileName($OcrExe) -ine 'tesseract.exe')) {
    throw 'Specify the full local path to a trusted tesseract.exe.'
}
$target = [IO.Path]::GetFullPath($ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($Exe))
if (!(Test-Path -LiteralPath $target -PathType Leaf)) { throw 'Missing LXTypeLoupe executable. Build first.' }
$dir = Join-Path ([IO.Path]::GetTempPath()) ('LX-proof-'+[guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $dir | Out-Null
try {
    $subject = Join-Path $dir 'LXTypeLoupe.exe'
    Copy-Item -LiteralPath $target -Destination $subject
    $fx = Join-Path $env:SystemRoot 'Microsoft.NET\Framework64\v4.0.30319'
    $test = Join-Path $dir 'Checks.exe'
    & "$fx\csc.exe" /nologo /codepage:65001 /platform:x64 /target:winexe "/out:$test" "/r:$subject" "/lib:$fx\WPF" /r:PresentationCore.dll,PresentationFramework.dll,WindowsBase.dll,System.Xaml.dll,System.Drawing.dll "$PSScriptRoot\Checks.cs"
    if ($LASTEXITCODE) { throw 'Test compilation failed.' }
    [IO.File]::WriteAllText((Join-Path $dir 'engine.txt'),[string]$OcrExe)
    Add-Type -Path "$PSScriptRoot\Desktop.cs"
    $rc = [PrivateDesk]::Run($dir,$subject,$test)
    $log = Join-Path $dir 'report.txt'
    if (Test-Path $log) { Get-Content -LiteralPath $log -Encoding UTF8 }
    if ($EvidenceDir) {
        $dest=(Get-Item -LiteralPath $EvidenceDir).FullName
        Get-ChildItem -LiteralPath $dir -File | Where-Object { $_.Name -match '^((en|zh|action|small-en|small-zh|manual|busy|error)\.png|report\.txt)$' } |
            Copy-Item -Destination $dest
    }
    if ($rc -ne 0) { throw "Isolated tests failed ($rc)." }
} finally {
    $actual = (Resolve-Path -LiteralPath $dir).Path
    if ([IO.Path]::GetDirectoryName($actual).TrimEnd('\') -eq [IO.Path]::GetTempPath().TrimEnd('\') -and
        [IO.Path]::GetFileName($actual) -match '^LX-proof-[a-f0-9]{32}$') {
        Remove-Item -LiteralPath $actual -Recurse -Force
    }
}
