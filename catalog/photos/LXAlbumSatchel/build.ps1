$ErrorActionPreference = 'Stop'
$framework = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319'
Push-Location $PSScriptRoot
try {
    [void](New-Item -Type Directory -Force -Path bin)
    Add-Type -AssemblyName PresentationCore,WindowsBase
    # Render the project's filled SVG paths to an ICO without a graphics toolchain.
    [xml]$art = Get-Content -LiteralPath icon.svg -Raw
    $images = foreach ($size in 16,24,32,48,64,128,256) {
        $v = New-Object Windows.Media.DrawingVisual
        $dc = $v.RenderOpen()
        $dc.PushTransform([Windows.Media.ScaleTransform]::new($size/64,$size/64))
        foreach ($path in $art.svg.path) {
            $dc.DrawGeometry([Windows.Media.Brush]$path.fill, $null, [Windows.Media.Geometry]::Parse($path.d))
        }
        $dc.Pop()
        $dc.Close()
        $bmp = [Windows.Media.Imaging.RenderTargetBitmap]::new($size,$size,96,96,[Windows.Media.PixelFormats]::Pbgra32)
        $bmp.Render($v)
        $png = New-Object Windows.Media.Imaging.PngBitmapEncoder
        $png.Frames.Add([Windows.Media.Imaging.BitmapFrame]::Create($bmp))
        $stream = New-Object IO.MemoryStream
        $png.Save($stream)
        [pscustomobject]@{Side=[byte]($size % 256); Bytes=$stream.ToArray()}
        $stream.Dispose()
    }
    $out = [IO.BinaryWriter]::new([IO.File]::Create((Join-Path $PSScriptRoot 'bin\app.ico')))
    try {
        $out.Write([uint16]0)
        $out.Write([uint16]1)
        $out.Write([uint16]$images.Count)
        $offset = 6 + $images.Count * 16
        foreach ($item in $images) {
            $out.Write([byte[]]@($item.Side,$item.Side,0,0,1,0,32,0))
            $out.Write([int]$item.Bytes.Length)
            $out.Write([int]$offset)
            $offset += $item.Bytes.Length
        }
        foreach ($item in $images) { $out.Write([byte[]]$item.Bytes) }
    } finally { $out.Dispose() }
    & "$framework\csc.exe" /nologo /platform:x64 /target:winexe /optimize+ /debug- /codepage:65001 "/lib:$framework\WPF" /r:PresentationCore.dll,PresentationFramework.dll,WindowsBase.dll,System.Xaml.dll,System.Drawing.dll,System.IO.Compression.dll /win32icon:bin\app.ico /resource:bin\app.ico,app.ico /resource:icon.svg,icon.svg /resource:src\Editor.xaml,Editor.xaml /resource:src\album.html,album.html /out:bin\LXAlbumSatchel.exe src\*.cs
    if ($LASTEXITCODE) { throw 'Build failed.' }
    Get-Item bin\LXAlbumSatchel.exe
} finally { Pop-Location }
