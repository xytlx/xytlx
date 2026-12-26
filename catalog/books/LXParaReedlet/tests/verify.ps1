[CmdletBinding()]
param([Parameter(Mandatory=$true)][string]$Exe, [string]$Screens)
$ErrorActionPreference = 'Stop'
if (-not [Environment]::Is64BitProcess) { throw 'Run in 64-bit Windows PowerShell.' }
$inputFile = (Resolve-Path -LiteralPath $Exe).ProviderPath
$work = Join-Path ([IO.Path]::GetTempPath()) ('Reedlet-' + [Guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $work | Out-Null
try {
    $target = Join-Path $work 'LXParaReedlet.exe'
    Copy-Item -LiteralPath $inputFile -Destination $target
    $fx = [Runtime.InteropServices.RuntimeEnvironment]::GetRuntimeDirectory()
    $refs = @('WindowsBase','PresentationFramework','PresentationCore','UIAutomationTypes') | ForEach-Object { '/r:' + (Join-Path $fx "WPF\$_.dll") }
    $tester = Join-Path $work 'Check.exe'
    & (Join-Path $fx 'csc.exe') /nologo /platform:x64 /codepage:65001 "/out:$tester" "/r:$target" /r:System.Xaml.dll @refs (Join-Path $PSScriptRoot 'Check.cs')
    if ($LASTEXITCODE) { throw 'Test build failed.' }
    if ($Screens) {
        [IO.Directory]::CreateDirectory($ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($Screens)) | Out-Null
        $Screens = (Resolve-Path -LiteralPath $Screens).ProviderPath
        & $tester $Screens
    } else { & $tester }
    if ($LASTEXITCODE) { throw 'Verification failed.' }
} finally {
    if ((Split-Path -Leaf $work) -match '^Reedlet-[a-f0-9]{32}$' -and
        (Split-Path -Parent $work) -eq [IO.Path]::GetTempPath().TrimEnd('\')) {
        Remove-Item -LiteralPath $work -Recurse -Force
    }
}
