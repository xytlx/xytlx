param([Parameter(Mandatory=$true)][string]$Exe,[string]$EvidenceDirectory)
$ErrorActionPreference = 'Stop'
$target = (Resolve-Path -LiteralPath $Exe).Path
$work = Join-Path ([IO.Path]::GetTempPath()) ('Satchel-' + [guid]::NewGuid().ToString('N'))
[void][IO.Directory]::CreateDirectory($work)
try {
    $evidence = '-'
    if ($EvidenceDirectory) {
        if (Test-Path -LiteralPath $EvidenceDirectory) { throw 'Choose a new directory.' }
        $evidence = (New-Item -ItemType Directory -Path $EvidenceDirectory).FullName
    }
    $framework = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319'
    $app = Join-Path $work 'LXAlbumSatchel.exe'
    Copy-Item -LiteralPath $target -Destination $app
    $runner = Join-Path $work 'Verify.exe'
    & "$framework\csc.exe" /nologo /platform:x64 /codepage:65001 /target:exe "/out:$runner" "/lib:$framework\WPF" "/r:$app" /r:System.Drawing.dll,System.IO.Compression.dll,System.IO.Compression.FileSystem.dll,PresentationFramework.dll,PresentationCore.dll,WindowsBase.dll,System.Xaml.dll "$PSScriptRoot\Fixtures.cs" "$PSScriptRoot\Verify.cs"
    if ($LASTEXITCODE) { throw 'Test build failed.' }
    & $runner $work $evidence
    if ($LASTEXITCODE) { throw 'Verification failed.' }
} finally {
    if ((Split-Path $work -Leaf) -match '^Satchel-[a-f0-9]{32}$') {
        Remove-Item -LiteralPath $work -Recurse -Force
    }
}
