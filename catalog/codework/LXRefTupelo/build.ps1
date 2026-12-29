param([string]$OutDir = "$PSScriptRoot/out")
$ErrorActionPreference = 'Stop'
$compiler = Join-Path $env:WINDIR 'Microsoft.NET/Framework64/v4.0.30319'
New-Item -ItemType Directory -Path $OutDir -Force | Out-Null
$OutDir = (Resolve-Path -LiteralPath $OutDir).Path
$work = Join-Path $env:TEMP ([guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $work | Out-Null
Push-Location $PSScriptRoot
try {
    & "$compiler/csc.exe" /nologo /utf8output /codepage:65001 /r:System.Drawing.dll "/out:$work\Mark.exe" src\IconWriter.cs
    if ($LASTEXITCODE) { throw 'Icon writer build failed' }
    & "$work\Mark.exe" "$work\App.ico"
    if ($LASTEXITCODE) { throw 'Icon generation failed' }
    & "$compiler/csc.exe" /nologo /utf8output /codepage:65001 /target:winexe /platform:x64 /optimize+ /debug- `
        "/out:$OutDir\LXRefTupelo.exe" "/win32icon:$work\App.ico" "/resource:$work\App.ico,Mark" `
        /resource:src\Layout.xaml,Layout "/lib:$compiler\WPF" `
        /r:WindowsBase.dll,PresentationCore.dll,PresentationFramework.dll,System.Xaml.dll,System.Windows.Forms.dll,System.Drawing.dll `
        src\Git.cs src\Text.cs src\Graph.cs src\Window.cs
    if ($LASTEXITCODE) { throw 'Build failed' }
} finally {
    Pop-Location
    foreach ($name in 'Mark.exe','App.ico') {
        if (Test-Path -LiteralPath "$work\$name") { Remove-Item -LiteralPath "$work\$name" }
    }
    Remove-Item -LiteralPath $work
}