$ErrorActionPreference = 'Stop'
if (-not [Environment]::Is64BitProcess) { throw 'Use 64-bit Windows PowerShell.' }
$fx = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319'
[void][IO.Directory]::CreateDirectory("$PSScriptRoot\bin")
$refs = @('System.Web.Extensions.dll','System.Xaml.dll',"$fx\WPF\PresentationFramework.dll","$fx\WPF\PresentationCore.dll","$fx\WPF\WindowsBase.dll","$fx\WPF\UIAutomationTypes.dll")
$options = $refs | ForEach-Object { "/reference:$_" }
$files = Get-ChildItem -Path "$PSScriptRoot\src\*.cs" | ForEach-Object { $_.FullName }
& "$PSScriptRoot\src\icon.ps1"
$options += @("/win32icon:$PSScriptRoot\bin\mark.ico","/resource:$PSScriptRoot\bin\mark.ico,mark.ico","/resource:$PSScriptRoot\icon.svg,icon.svg","/resource:$PSScriptRoot\src\View.xaml,View.xaml","/resource:$PSScriptRoot\src\labels.json,labels.json")
& "$fx\csc.exe" /nologo /target:winexe /platform:x64 /optimize+ /codepage:65001 /warnaserror+ "/out:$PSScriptRoot\bin\LXGapFerry.exe" @options @files
if ($LASTEXITCODE) { throw 'Compilation failed.' }
