param([string]$Out = "$PSScriptRoot\out", [string]$EngineZip, [switch]$Test)
$ErrorActionPreference="Stop"
$fx="$env:windir\Microsoft.NET\Framework64\v4.0.30319"
$refs = @("System.Xaml","System.Xml","System.Core","System.Runtime.Serialization","System.Web.Extensions","System.Drawing","WPF\WindowsBase","WPF\PresentationCore","WPF\PresentationFramework") | ForEach-Object { "/r:$fx\$_.dll" }
$opts=@("/nologo","/optimize+","/platform:x64","/codepage:65001")+$refs
[void][IO.Directory]::CreateDirectory($Out)
$exe=Join-Path $Out "LXVoiceCalyx.exe"
$src=@(Get-ChildItem "$PSScriptRoot\src\*.cs" | ForEach-Object FullName)
if ($Test) {
    $speech=Get-ChildItem "$env:windir\Microsoft.NET\assembly\GAC_MSIL\System.Speech\*\System.Speech.dll"|Select-Object -First 1
    $qa=Join-Path $Out "Checks.exe"
    & "$fx\csc.exe" @opts /target:exe /main:Checks "/out:$qa" "/r:$($speech.FullName)" @src "$PSScriptRoot\tests\Checks.cs"
    if ($LASTEXITCODE) {throw "Test build failed"}
    & $qa
    if ($LASTEXITCODE) {throw "Tests failed"}
    return
}
& "$fx\csc.exe" @opts /target:winexe "/win32icon:$PSScriptRoot\art\icon.ico" "/resource:$PSScriptRoot\src\Window.xaml,Window.xaml" "/out:$exe" @src
if ($LASTEXITCODE) {throw "Build failed"}
if ($EngineZip) {
    if ((Get-FileHash -LiteralPath $EngineZip).Hash -ne 'ecca07b277d943e9b9f4712856a144b857271a6b333104e511e1988e80db582b') {throw "Wrong whisper.cpp archive"}
    Add-Type -AssemblyName System.IO.Compression.FileSystem
    $archive=[IO.Compression.ZipFile]::OpenRead($EngineZip)
    $dir=Join-Path $Out engine
    [void][IO.Directory]::CreateDirectory($dir)
    try {
        foreach($item in $archive.Entries){
            if($item.FullName -match '^Release/(whisper-cli\.exe|whisper\.dll|ggml(?:-base|-cpu-[a-z0-9]+)?\.dll)$'){
                [IO.Compression.ZipFileExtensions]::ExtractToFile($item,(Join-Path $dir $item.Name),$true)
            }
        }
    } finally {$archive.Dispose()}
    if (!(Test-Path "$dir\whisper-cli.exe")) {throw "Missing CPU engine"}
    foreach($f in 'LICENSE','RIGHTS.md','THIRD-PARTY.txt','README.md','README.zh-CN.md') {Copy-Item -LiteralPath "$PSScriptRoot\$f" -Destination $Out}
}
