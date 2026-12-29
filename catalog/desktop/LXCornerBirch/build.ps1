[CmdletBinding()]
param([switch]$Test, [string]$Capture, [string]$Binary)
$ErrorActionPreference='Stop'
$fx=Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319'
$csc=Join-Path $fx csc.exe
$refs=@('System.dll','System.Core.dll','System.Drawing.dll','System.Windows.Forms.dll','System.Web.Extensions.dll','System.Xml.dll','System.Xaml.dll','WPF\WindowsBase.dll','WPF\PresentationCore.dll','WPF\PresentationFramework.dll') | ForEach-Object {"/reference:$(Join-Path $fx $_)"}
$flags=@('/nologo','/optimize+','/platform:x64','/win32manifest:src\app.manifest','/warnaserror+','/codepage:65001') + $refs
Push-Location $PSScriptRoot
try {
    New-Item -ItemType Directory -Force bin | Out-Null
    if (!$Binary) {
        & $csc @flags /out:bin\Icon.exe tools\Icon.cs
        if ($LASTEXITCODE) { throw 'Icon compilation failed' }
        & .\bin\Icon.exe
        if ($LASTEXITCODE) { throw 'Icon rendering failed' }
        & $csc @flags /target:winexe /out:bin\LXCornerBirch.exe /win32icon:bin\Birch.ico /resource:bin\Birch.ico,Birch.ico /resource:src\Styles.xaml,Styles.xaml /resource:src\messages.json,messages.json src\*.cs
        if ($LASTEXITCODE) { throw 'Build failed' }
        $Binary='bin\LXCornerBirch.exe'
    }
    if ($Test) {
        if ((Resolve-Path -LiteralPath $Binary).Path -ne (Join-Path $PSScriptRoot 'bin\LXCornerBirch.exe')) {
            Copy-Item -LiteralPath $Binary -Destination bin\LXCornerBirch.exe
        }
        & $csc @flags /reference:bin\LXCornerBirch.exe /out:bin\Checks.exe tests\*.cs
        if ($LASTEXITCODE) { throw 'Test compilation failed' }
        & .\bin\Checks.exe $Capture
        if ($LASTEXITCODE) { throw 'Check failed' }
    }
} finally { Pop-Location }