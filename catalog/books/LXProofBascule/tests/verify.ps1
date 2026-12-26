param(
    [Parameter(Mandatory=$true)][string]$Exe,
    [string]$Output
)
$ErrorActionPreference = 'Stop'
if (-not (Test-Path -LiteralPath $Exe -PathType Leaf)) { throw 'Missing release executable' }
if (-not $Output) {
    $Output = Join-Path ([IO.Path]::GetTempPath()) ('Proof-' + [guid]::NewGuid().ToString('N'))
}
$folder = [IO.Directory]::CreateDirectory($ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($Output)).FullName
$run = [IO.Directory]::CreateDirectory((Join-Path $folder ([guid]::NewGuid().ToString('N')))).FullName
$fx = "$env:windir\Microsoft.NET\Framework64\v4.0.30319"
$target = Join-Path $run 'LXProofBascule.exe'
Copy-Item -LiteralPath $Exe -Destination $target
if ((Get-FileHash -LiteralPath $Exe).Hash -ne (Get-FileHash -LiteralPath $target).Hash) { throw 'Copy failed' }
$check = Join-Path $run 'Checks.exe'
& "$fx\csc.exe" /nologo /platform:x64 "/out:$check" "/r:$target" "/lib:$fx\WPF" /r:PresentationFramework.dll /r:PresentationCore.dll /r:WindowsBase.dll /r:System.Xaml.dll "$PSScriptRoot\Checks.cs"
if ($LASTEXITCODE) { throw 'Test build failed' }
& $check $run
if ($LASTEXITCODE) { throw "Checks failed ($LASTEXITCODE)" }
Write-Output "Evidence $run"
