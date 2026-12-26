[CmdletBinding()]
param()
$ErrorActionPreference = 'Stop'
if (![Environment]::Is64BitProcess -or [Threading.Thread]::CurrentThread.ApartmentState -ne 'STA') {
    throw 'Build with 64-bit Windows PowerShell 5.1 -STA.'
}
$fx = Join-Path $env:SystemRoot 'Microsoft.NET\Framework64\v4.0.30319'
$out = Join-Path $PSScriptRoot 'bin'
[IO.Directory]::CreateDirectory($out) | Out-Null
Add-Type -AssemblyName PresentationCore,WindowsBase,PresentationFramework
# The icon uses only filled path geometry shared by SVG and WPF.
[xml]$svg=Get-Content -LiteralPath "$PSScriptRoot\icon.svg" -Raw -Encoding UTF8
$visual=New-Object Windows.Media.DrawingVisual
$ctx=$visual.RenderOpen()
foreach ($p in $svg.svg.path) {
    $g=[Windows.Media.Geometry]::Parse($p.d)
    $ctx.DrawGeometry(([Windows.Media.BrushConverter]::new().ConvertFromString($p.fill)),$null,$g)
}
$ctx.Close()
$iconPath=Join-Path $out 'mark.ico'
$ico=New-Object IO.BinaryWriter([IO.File]::Create($iconPath))
try {
    $sizes=16,24,32,48,64,128,256
    $ico.Write([uint16]0); $ico.Write([uint16]1); $ico.Write([uint16]$sizes.Count)
    $offset=6+16*$sizes.Count
    $frames=@()
    foreach($n in $sizes){
        $bmp=[Windows.Media.Imaging.RenderTargetBitmap]::new($n,$n,1.5*$n,1.5*$n,[Windows.Media.PixelFormats]::Pbgra32)
        $bmp.Render($visual)
        $png=New-Object Windows.Media.Imaging.PngBitmapEncoder
        $png.Frames.Add([Windows.Media.Imaging.BitmapFrame]::Create($bmp))
        $stream=New-Object IO.MemoryStream
        $png.Save($stream)
        $frames+=,($stream.ToArray())
        $ico.Write([byte]($n%256)); $ico.Write([byte]($n%256)); $ico.Write([uint16]0)
        $ico.Write([uint16]1); $ico.Write([uint16]32)
        $ico.Write([int]$stream.Length); $ico.Write([int]$offset)
        $offset+=$stream.Length
        $stream.Dispose()
    }
    foreach($bytes in $frames){ $ico.Write([byte[]]$bytes) }
} finally { $ico.Dispose() }
Push-Location $PSScriptRoot
try {
    & "$fx\csc.exe" /nologo /optimize+ /codepage:65001 /platform:x64 /target:winexe /warnaserror+ /debug- /out:bin\LXTypeLoupe.exe /win32icon:bin\mark.ico "/lib:$fx\WPF" /r:WindowsBase.dll,PresentationCore.dll,PresentationFramework.dll,System.Xaml.dll /resource:bin\mark.ico,mark /resource:src\Studio.xaml,studio /resource:src\locales.txt,locales src\Core.cs src\Studio.cs
    if ($LASTEXITCODE) { throw "Compiler exit $LASTEXITCODE." }
    Write-Output 'Built bin\LXTypeLoupe.exe'
} finally { Pop-Location }
