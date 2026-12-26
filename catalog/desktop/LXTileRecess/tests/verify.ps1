[CmdletBinding()]
param([Parameter(Mandatory=$true)][string]$Exe,[string]$Captures)
$ErrorActionPreference='Stop'
if (-not [Environment]::Is64BitProcess) {throw 'Use 64-bit Windows PowerShell.'}
$binary=Get-Item -LiteralPath $Exe
$root=Join-Path ([IO.Path]::GetTempPath()) ('TileCheck'+[Guid]::NewGuid().ToString('N'))
[void][IO.Directory]::CreateDirectory($root)
try {
    $target=Join-Path $root 'LXTileRecess.exe'
    Copy-Item -LiteralPath $binary.FullName -Destination $target
    if ((Get-FileHash -LiteralPath $target).Hash -ne (Get-FileHash -LiteralPath $binary.FullName).Hash) {throw 'Copy mismatch'}
    $fx=Join-Path $env:windir 'Microsoft.NET\Framework64\v4.0.30319'
    $hostExe=Join-Path $root 'Checks.exe'
    $native=Join-Path $PSScriptRoot 'Private.cs'
    & "$fx\csc.exe" /nologo /codepage:65001 /target:winexe /platform:x64 /warnaserror /optimize+ "/out:$hostExe" "/r:$target" "/lib:$fx\WPF" /r:PresentationCore.dll,PresentationFramework.dll,WindowsBase.dll,System.Xaml.dll,System.Drawing.dll,System.Windows.Forms.dll,UIAutomationProvider.dll,UIAutomationTypes.dll "/win32manifest:$PSScriptRoot\..\src\app.manifest" $native "$PSScriptRoot\Checks.cs"
    if ($LASTEXITCODE) {throw 'Verification harness did not compile'}
    Add-Type -Path $native
    $exit=[PrivateRun]::Launch($root)
    $log=Join-Path $root 'report.txt'
    if (Test-Path -LiteralPath $log){Get-Content -Encoding UTF8 -LiteralPath $log}
    if ($exit -ne 0 -or !(Test-Path -LiteralPath $log) -or (Get-Content -LiteralPath $log -Tail 1) -ne 'PASS') {throw "Private test failed ($exit)"}
    if ($Captures) {
        [void][IO.Directory]::CreateDirectory($ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($Captures))
        foreach($n in 'en','action','zh'){Copy-Item -LiteralPath (Join-Path $root "$n.png") -Destination (Join-Path $Captures "$n.png")}
    }
} finally {
    $abs=[IO.Path]::GetFullPath($root)
    if ((Split-Path $abs -Parent) -eq ([IO.Path]::GetTempPath()).TrimEnd('\') -and (Split-Path $abs -Leaf) -match '^TileCheck[a-f0-9]{32}$'){
        for($try=0;$try -lt 8 -and (Test-Path -LiteralPath $abs);$try++){
            Start-Sleep -Milliseconds 200
            Remove-Item -LiteralPath $abs -Recurse -Force -ErrorAction SilentlyContinue
        }
        if(Test-Path -LiteralPath $abs){Write-Warning 'A system component still holds a file in the disposable test profile.'}
    }
}
