[CmdletBinding()]
param([Parameter(Mandatory=$true)][string]$Exe,[string]$OcrExe,[string]$Screens,[switch]$Benchmark)
$ErrorActionPreference = 'Stop'
if ([Threading.Thread]::CurrentThread.ApartmentState -ne 'STA' -or ![Environment]::Is64BitProcess) { throw 'Use 64-bit Windows PowerShell -STA.' }
if ($Benchmark -and !$OcrExe) { throw 'Benchmark needs an explicitly selected local Tesseract 5.' }
$target=(Get-Item -LiteralPath $Exe).FullName
$testDir=Join-Path ([IO.Path]::GetTempPath()) ('TillTest-'+[guid]::NewGuid().ToString('N'))
[void][IO.Directory]::CreateDirectory($testDir)
try {
  if ($Screens) { $Screens=[IO.Directory]::CreateDirectory($Screens).FullName }
  $refs=@('PresentationFramework','PresentationCore','WindowsBase','System.Xaml','System.Drawing','System','System.Core')
  Add-Type -AssemblyName $refs
  [void][Reflection.Assembly]::LoadFrom($target)
  $fw=Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319'
  $dll=Join-Path $testDir 'Checks.dll'
  & "$fw\csc.exe" /nologo /codepage:65001 /target:library /platform:x64 /r:System.Drawing.dll /r:System.Xaml.dll "/r:$fw\WPF\PresentationCore.dll" "/r:$fw\WPF\PresentationFramework.dll" "/r:$fw\WPF\WindowsBase.dll" "/r:$target" "/out:$dll" "$PSScriptRoot\Checks.cs"
  if ($LASTEXITCODE) { throw 'Test compilation failed.' }
  [void][Reflection.Assembly]::Load([IO.File]::ReadAllBytes($dll))
  [TillChecks]::Run($testDir,$OcrExe,$Screens,$Benchmark.IsPresent)
} finally {
  $parent=[IO.Path]::GetFullPath([IO.Path]::GetTempPath()).TrimEnd('\')
  if ((Split-Path $testDir -Parent) -eq $parent -and (Split-Path $testDir -Leaf) -match '^TillTest-[0-9a-f]{32}$') {
    Remove-Item -LiteralPath $testDir -Force -Recurse
  }
}
