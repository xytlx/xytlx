$ErrorActionPreference = 'Stop'
if (-not [Environment]::Is64BitProcess) { throw 'Use 64-bit Windows PowerShell.' }
Add-Type -AssemblyName PresentationCore, PresentationFramework, WindowsBase
$fx = "$env:SystemRoot\Microsoft.NET\Framework64\v4.0.30319"
$bin = Join-Path $PSScriptRoot 'bin'
[void][IO.Directory]::CreateDirectory($bin)
$ico = Join-Path $bin 'Clock.ico'
$app = Join-Path $bin 'LXShotMeridian.exe'
# Rasterize the original filled vector paths with WPF for Explorer and the window.
[xml]$svg = [IO.File]::ReadAllText((Join-Path $PSScriptRoot 'icon.svg'))
$frames = @(16,24,32,48,64,128,256)
$streams = @()
foreach ($size in $frames) {
    $v = New-Object Windows.Media.DrawingVisual
    $draw = $v.RenderOpen()
    $draw.PushTransform([Windows.Media.ScaleTransform]::new($size/64.0,$size/64.0))
    foreach ($path in $svg.svg.path) {
        $brush = [Windows.Media.BrushConverter]::new().ConvertFromString($path.fill)
        $draw.DrawGeometry($brush,$null,[Windows.Media.Geometry]::Parse($path.d))
    }
    $draw.Pop()
    $draw.Close()
    $img = [Windows.Media.Imaging.RenderTargetBitmap]::new($size,$size,96,96,[Windows.Media.PixelFormats]::Pbgra32)
    $img.Render($v)
    $encoder = [Windows.Media.Imaging.PngBitmapEncoder]::new()
    $encoder.Frames.Add([Windows.Media.Imaging.BitmapFrame]::Create($img))
    $s = [IO.MemoryStream]::new()
    $encoder.Save($s)
    $streams += $s
}
$w = [IO.BinaryWriter]::new([IO.File]::Create($ico))
try {
    $w.Write([uint16]0)
    $w.Write([uint16]1)
    $w.Write([uint16]$frames.Count)
    $pos = 6 + 16*$frames.Count
    for ($i=0;$i -lt $frames.Count;$i++) {
        $w.Write([uint32](($frames[$i] % 256)*257))
        $w.Write([uint16]1)
        $w.Write([uint16]32)
        $w.Write([uint32]$streams[$i].Length)
        $w.Write([uint32]$pos)
        $pos += $streams[$i].Length
    }
    foreach ($s in $streams) { $w.Write($s.ToArray()); $s.Dispose() }
} finally { $w.Dispose() }
$refs = @("/r:$fx\WPF\PresentationCore.dll","/r:$fx\WPF\PresentationFramework.dll","/r:$fx\WPF\WindowsBase.dll","/r:System.Xaml.dll")
$source = @('Exif.cs','Clocks.cs','Review.cs','Desk.cs','Timeline.cs','App.cs') | ForEach-Object { Join-Path $PSScriptRoot $_ }
& "$fx\csc.exe" /nologo /codepage:65001 /warnaserror+ /target:winexe /platform:x64 /optimize+ "/out:$app" "/win32icon:$ico" "/resource:$ico,clock.ico" "/resource:$PSScriptRoot\icon.svg,icon.svg" "/resource:$PSScriptRoot\Theme.xaml,Theme.xaml" @refs @source
if ($LASTEXITCODE) { throw 'Build failed.' }
Remove-Item -LiteralPath $ico
Write-Output $app
