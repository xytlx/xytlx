[CmdletBinding()]
param()
$ErrorActionPreference = 'Stop'
if (-not [Environment]::Is64BitProcess -or [Threading.Thread]::CurrentThread.ApartmentState -ne 'STA') {
    throw 'Run this script with 64-bit Windows PowerShell -STA.'
}
Add-Type -AssemblyName WindowsBase,PresentationCore,PresentationFramework
Push-Location -LiteralPath $PSScriptRoot
try {
    $out = Join-Path $PSScriptRoot 'bin'
    [IO.Directory]::CreateDirectory($out) | Out-Null
    $ico = Join-Path $out 'app.ico'
    [xml]$svg = Get-Content -LiteralPath icon.svg -Encoding UTF8 -Raw
    $images = @()
    foreach ($size in 16,24,32,48,64,128,256) {
        $visual = New-Object Windows.Media.DrawingVisual
        $draw = $visual.RenderOpen()
        $draw.PushTransform([Windows.Media.ScaleTransform]::new($size/64.0,$size/64.0))
        foreach ($p in $svg.svg.path) {
            $draw.DrawGeometry([Windows.Media.Brush]$p.fill,$null,[Windows.Media.Geometry]::Parse($p.d))
        }
        $draw.Pop()
        $draw.Close()
        $render = [Windows.Media.Imaging.RenderTargetBitmap]::new($size,$size,96,96,[Windows.Media.PixelFormats]::Pbgra32)
        $render.Render($visual)
        $png = New-Object Windows.Media.Imaging.PngBitmapEncoder
        $png.Frames.Add([Windows.Media.Imaging.BitmapFrame]::Create($render))
        $stream = New-Object IO.MemoryStream
        $png.Save($stream)
        $images += @{ Size=$size; Data=$stream.ToArray() }
        $stream.Dispose()
    }
    $writer = [IO.BinaryWriter]::new([IO.File]::Create($ico))
    try {
        $writer.Write([uint16]0)
        $writer.Write([uint16]1)
        $writer.Write([uint16]$images.Count)
        $offset = 6 + 16 * $images.Count
        foreach ($image in $images) {
            $writer.Write([byte]($image.Size % 256))
            $writer.Write([byte]($image.Size % 256))
            $writer.Write([uint16]0)
            $writer.Write([uint16]1)
            $writer.Write([uint16]32)
            $writer.Write([int]$image.Data.Length)
            $writer.Write([int]$offset)
            $offset += $image.Data.Length
        }
        foreach ($image in $images) { $writer.Write([byte[]]$image.Data) }
    } finally { $writer.Dispose() }
    $fx = [Runtime.InteropServices.RuntimeEnvironment]::GetRuntimeDirectory()
    $refs = @('WindowsBase','PresentationFramework','PresentationCore','UIAutomationTypes') | ForEach-Object { '/r:' + (Join-Path $fx "WPF\$_.dll") }
    & (Join-Path $fx 'csc.exe') /nologo /codepage:65001 /optimize+ /target:winexe /platform:x64 /warnaserror+ /out:bin\LXParaReedlet.exe /win32icon:bin\app.ico /resource:bin\app.ico,app.ico /resource:icon.svg,icon.svg /resource:Reader.xaml,Reader.xaml /r:System.Xaml.dll /r:Microsoft.CSharp.dll @refs Core.cs Speech.cs Reader.cs
    if ($LASTEXITCODE) { throw 'C# build failed.' }
    Write-Output 'Built bin\LXParaReedlet.exe'
} finally { Pop-Location }
