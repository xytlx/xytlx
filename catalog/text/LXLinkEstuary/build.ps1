$ErrorActionPreference='Stop'
if ([Threading.Thread]::CurrentThread.ApartmentState -ne 'STA') { throw 'Use powershell.exe -STA.' }
Add-Type -AssemblyName WindowsBase,PresentationCore,PresentationFramework
$fx=Join-Path $env:windir 'Microsoft.NET\Framework64\v4.0.30319'
$bin=Join-Path $PSScriptRoot 'bin'
[IO.Directory]::CreateDirectory($bin) | Out-Null

# The project icon uses only filled SVG paths with WPF-compatible geometry.
[xml]$svg=Get-Content -LiteralPath "$PSScriptRoot\icon.svg" -Encoding UTF8 -Raw
$sizes=16,24,32,48,64,128,256
$frames=@()
foreach ($size in $sizes) {
    $visual=New-Object Windows.Media.DrawingVisual
    $pen=$visual.RenderOpen()
    $pen.PushTransform([Windows.Media.ScaleTransform]::new($size/64.0,$size/64.0))
    foreach($shape in $svg.svg.path) {
        $pen.DrawGeometry([Windows.Media.Brush]$shape.fill,$null,[Windows.Media.Geometry]::Parse($shape.d))
    }
    $pen.Pop()
    $pen.Close()
    $image=[Windows.Media.Imaging.RenderTargetBitmap]::new($size,$size,96,96,[Windows.Media.PixelFormats]::Pbgra32)
    $image.Render($visual)
    $encoder=New-Object Windows.Media.Imaging.PngBitmapEncoder
    $encoder.Frames.Add([Windows.Media.Imaging.BitmapFrame]::Create($image))
    $memory=New-Object IO.MemoryStream
    $encoder.Save($memory)
    $frames+=,($memory.ToArray())
    $memory.Dispose()
}
$ico=Join-Path $bin 'application.ico'
$writer=[IO.BinaryWriter]::new([IO.File]::Create($ico))
try {
    $writer.Write([uint16]0)
    $writer.Write([uint16]1)
    $writer.Write([uint16]$sizes.Count)
    $offset=6+16*$sizes.Count
    for ($i=0;$i -lt $sizes.Count;$i++) {
        $side=[byte]($sizes[$i] % 256)
        $writer.Write([byte[]]@($side,$side,0,0))
        $writer.Write([uint16]1)
        $writer.Write([uint16]32)
        $writer.Write([int]$frames[$i].Length)
        $writer.Write([int]$offset)
        $offset+=$frames[$i].Length
    }
    foreach ($frame in $frames) { $writer.Write([byte[]]$frame) }
} finally { $writer.Dispose() }
$target=Join-Path $bin 'LXLinkEstuary.exe'
& "$fx\csc.exe" /nologo /platform:x64 /target:winexe /optimize+ /codepage:65001 "/out:$target" "/win32icon:$ico" "/resource:$PSScriptRoot\icon.svg,icon.svg" "/resource:$PSScriptRoot\Window.xaml,Window.xaml" "/lib:$fx\WPF" /r:WindowsBase.dll,PresentationCore.dll,PresentationFramework.dll,System.Xaml.dll,System.Windows.Forms.dll "$PSScriptRoot\Engine.cs" "$PSScriptRoot\Shell.cs"
if ($LASTEXITCODE) { throw 'Build failed.' }
Write-Output $target
