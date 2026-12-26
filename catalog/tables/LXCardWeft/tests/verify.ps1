param([Parameter(Mandatory=$true)][string]$Exe,[string]$Screens)
$ErrorActionPreference = 'Stop'
if (-not [Environment]::Is64BitProcess -or [Threading.Thread]::CurrentThread.ApartmentState -ne 'STA') { throw 'Use x64 Windows PowerShell with -STA.' }
if (-not (Test-Path -LiteralPath $Exe -PathType Leaf)) { throw 'Expected the standalone application for the import and export tests.' }
$Exe = (Resolve-Path -LiteralPath $Exe).Path
if ($Screens) { $Screens = (Resolve-Path -LiteralPath $Screens).Path }
$runtime = Join-Path $env:windir 'Microsoft.NET\Framework64\v4.0.30319'
$temp = Join-Path ([IO.Path]::GetTempPath()) ('CardWeftTests-' + [Guid]::NewGuid().ToString('N'))
[void][IO.Directory]::CreateDirectory($temp)
try {
    $dll = Join-Path $temp 'Checks.dll'
    & "$runtime\csc.exe" /nologo /target:library /codepage:65001 /platform:x64 /warnaserror "/out:$dll" "/reference:$Exe" "/lib:$runtime\WPF" /reference:WindowsBase.dll,PresentationCore.dll,PresentationFramework.dll,System.Xaml.dll,System.Drawing.dll "$PSScriptRoot\Checks.cs" "$PSScriptRoot\PrivateDesktop.cs"
    if ($LASTEXITCODE) { throw 'Test compilation failed.' }
    [void][Reflection.Assembly]::LoadFrom($Exe)
    [void][Reflection.Assembly]::Load([IO.File]::ReadAllBytes($dll))
    [Checks]::Run($Exe, $temp, $Screens)
} finally {
    if (Test-Path -LiteralPath $temp) { Remove-Item -LiteralPath $temp -Force -Recurse }
}
