param([Parameter(Mandatory)][string]$App,[Parameter(Mandatory)][string]$Work,[Parameter(Mandatory)][string]$Model,[string]$Mode='smoke')
$ErrorActionPreference='Stop'
$fx="$env:windir\Microsoft.NET\Framework64\v4.0.30319"
$refs=@("System.Xaml","System.Core","System.Web.Extensions","WPF\WindowsBase","WPF\PresentationCore","WPF\PresentationFramework") | ForEach-Object { "/r:$fx\$_.dll" }
$speech=Get-ChildItem "$env:windir\Microsoft.NET\assembly\GAC_MSIL\System.Speech\*\System.Speech.dll"|Select-Object -First 1
[void][IO.Directory]::CreateDirectory($Work)
$env:TEMP=$env:TMP=$Work
$test=Join-Path $Work WindowTests.exe
$assembly=Join-Path $App LXVoiceCalyx.exe
# Reference the extracted application directly. The test runner is outside the application folder.
& "$fx\csc.exe" /nologo /target:exe /main:WindowTests /platform:x64 /codepage:65001 @refs "/r:$assembly" "/r:$($speech.FullName)" "/out:$test" "$PSScriptRoot\Checks.cs" "$PSScriptRoot\WindowTests.cs"
if($LASTEXITCODE){throw "Window checks did not compile"}
Copy-Item -LiteralPath $assembly -Destination $Work -Force
if((Get-FileHash $assembly).Hash -ne (Get-FileHash "$Work\LXVoiceCalyx.exe").Hash){throw "Copy differs"}
[void][IO.Directory]::CreateDirectory("$Work\engine")
Get-ChildItem "$App\engine" -File | Copy-Item -Destination "$Work\engine" -Force
if($Mode -eq "compile"){return}
& $test $Work $Model $Mode
if($LASTEXITCODE){throw "Window checks failed"}
