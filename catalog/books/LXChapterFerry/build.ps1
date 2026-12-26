$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest
Push-Location -LiteralPath $PSScriptRoot
try {
    Add-Type -AssemblyName PresentationCore,WindowsBase
    $fw=Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319'
    $bin=[IO.Directory]::CreateDirectory((Join-Path $PSScriptRoot 'bin')).FullName
    $icon=Join-Path $bin 'app.ico'
    $svg=[xml](Get-Content -LiteralPath 'icon.svg' -Raw -Encoding UTF8)
    $ico=[IO.BinaryWriter]::new([IO.File]::Create($icon))
    try {
        $ico.Write([uint16]0); $ico.Write([uint16]1); $ico.Write([uint16]1)
        $ico.Write([uint32]0); $ico.Write([uint16]1); $ico.Write([uint16]32)
        $visual=[Windows.Media.DrawingVisual]::new()
        $dc=$visual.RenderOpen()
        $dc.PushTransform([Windows.Media.ScaleTransform]::new(4,4))
        foreach($part in $svg.svg.path) {
            $brush=[Windows.Media.SolidColorBrush]::new([Windows.Media.ColorConverter]::ConvertFromString($part.fill))
            $dc.DrawGeometry($brush,$null,[Windows.Media.Geometry]::Parse($part.d))
        }
        $dc.Pop(); $dc.Close()
        $image=[Windows.Media.Imaging.RenderTargetBitmap]::new(256,256,96,96,[Windows.Media.PixelFormats]::Pbgra32)
        $image.Render($visual)
        $png=[Windows.Media.Imaging.PngBitmapEncoder]::new()
        $png.Frames.Add([Windows.Media.Imaging.BitmapFrame]::Create($image))
        $stream=[IO.MemoryStream]::new()
        $png.Save($stream)
        $ico.Write([uint32]$stream.Length); $ico.Write([uint32]22)
        $ico.Write($stream.ToArray()); $stream.Dispose()
    } finally { $ico.Dispose() }
    $refs='PresentationCore','PresentationFramework','WindowsBase' | ForEach-Object { "/reference:$fw\WPF\$_.dll" }
    $sources=(Get-ChildItem -LiteralPath src -Filter '*.cs' -File).FullName
    & "$fw\csc.exe" /nologo /utf8output /codepage:65001 /target:winexe /platform:x64 /optimize+ /warnaserror+ /win32icon:bin\app.ico /out:bin\LXChapterFerry.exe /resource:src\Desk.xaml,desk /resource:icon.svg,icon /reference:System.Xaml.dll /reference:System.Xml.Linq.dll /reference:System.Drawing.dll $refs $sources
    if ($LASTEXITCODE -ne 0) { throw 'Build failed' }
    Write-Output 'Built bin/LXChapterFerry.exe'
} finally { Pop-Location }
