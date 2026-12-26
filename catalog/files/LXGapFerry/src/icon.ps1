# Rasterize our path-only SVG with the same Windows drawing engine as the app.
Add-Type -AssemblyName PresentationCore,WindowsBase,PresentationFramework
[xml]$svg = Get-Content -LiteralPath "$PSScriptRoot\..\icon.svg" -Raw -Encoding UTF8
$draw = New-Object Windows.Media.DrawingVisual
$ctx = $draw.RenderOpen()
$ctx.PushTransform([Windows.Media.ScaleTransform]::new(4,4))
foreach ($shape in $svg.svg.path) {
    $color = [Windows.Media.BrushConverter]::new().ConvertFromString($shape.fill)
    $ctx.DrawGeometry($color,$null,[Windows.Media.Geometry]::Parse($shape.d))
}
$ctx.Pop()
$ctx.Close()
$b = [Windows.Media.Imaging.RenderTargetBitmap]::new(256,256,96,96,[Windows.Media.PixelFormats]::Pbgra32)
$b.Render($draw)
$png = [Windows.Media.Imaging.PngBitmapEncoder]::new()
$png.Frames.Add([Windows.Media.Imaging.BitmapFrame]::Create($b))
$buffer = [IO.MemoryStream]::new()
$png.Save($buffer)
$out = [IO.BinaryWriter]::new([IO.File]::Create("$PSScriptRoot\..\bin\mark.ico"))
try {
    $out.Write([byte[]](0,0,1,0,1,0,0,0,0,0,1,0,32,0))
    $out.Write([int]$buffer.Length)
    $out.Write([int]22)
    $out.Write($buffer.ToArray())
} finally { $out.Dispose(); $buffer.Dispose() }
