$ErrorActionPreference = 'Stop'
if (-not [Environment]::Is64BitProcess) { throw 'Run 64-bit Windows PowerShell.' }
Push-Location $PSScriptRoot
try {
    $fx = "$env:windir\Microsoft.NET\Framework64\v4.0.30319"
    $meta = "$env:windir\System32\WinMetadata"
    [void][IO.Directory]::CreateDirectory("$PSScriptRoot\bin")
    Add-Type -AssemblyName PresentationCore,WindowsBase
    # The icon uses only filled paths, in a 96 by 96 viewBox.
    $svg = [xml](Get-Content icon.svg -Raw -Encoding UTF8)
    $brushes = New-Object Windows.Media.BrushConverter
    $sizes = @(16,24,32,48,64,128,256)
    $offset = 6 + 16 * $sizes.Length
    $data = @()
    $writer = New-Object IO.BinaryWriter([IO.File]::Create("$PSScriptRoot\bin\app.ico"))
    try {
        $writer.Write([uint16]0)
        $writer.Write([uint16]1)
        $writer.Write([uint16]$sizes.Length)
        foreach ($size in $sizes) {
            $v = New-Object Windows.Media.DrawingVisual
            $dc = $v.RenderOpen()
            $dc.PushTransform([Windows.Media.ScaleTransform]::new($size/96,$size/96))
            foreach ($p in $svg.svg.path) {
                $dc.DrawGeometry($brushes.ConvertFromString($p.fill),$null,[Windows.Media.Geometry]::Parse($p.d))
            }
            $dc.Pop()
            $dc.Close()
            $bmp = [Windows.Media.Imaging.RenderTargetBitmap]::new($size,$size,96,96,[Windows.Media.PixelFormats]::Pbgra32)
            $bmp.Render($v)
            $encoder = New-Object Windows.Media.Imaging.PngBitmapEncoder
            $encoder.Frames.Add([Windows.Media.Imaging.BitmapFrame]::Create($bmp))
            $stream = New-Object IO.MemoryStream
            $encoder.Save($stream)
            $data += ,$stream.ToArray()
            $writer.Write([byte]($size % 256))
            $writer.Write([byte]($size % 256))
            $writer.Write([uint16]0)
            $writer.Write([uint16]1)
            $writer.Write([uint16]32)
            $writer.Write([int]$stream.Length)
            $writer.Write([int]$offset)
            $offset += $stream.Length
            $stream.Dispose()
        }
        foreach ($bytes in $data) { $writer.Write([byte[]]$bytes) }
    } finally { $writer.Dispose() }
    $refs = @('System.Xaml','PresentationCore','PresentationFramework','WindowsBase','System.Runtime','System.Runtime.WindowsRuntime','System.Web.Extensions','System.Drawing') | ForEach-Object { "/r:$_.dll" }
    $refs += @('Foundation','Data','Storage','UI','Graphics') | ForEach-Object { "/r:$meta\Windows.$_.winmd" }
    $res = @('icon.svg') + @(Get-ChildItem src -File | Where-Object Extension -in '.xaml','.json' | ForEach-Object FullName)
    $embed = @($res | ForEach-Object { "/resource:$_,$([IO.Path]::GetFileName($_))" })
    & "$fx\csc.exe" /nologo /utf8output /target:winexe /platform:x64 /optimize+ /debug- /win32icon:bin/app.ico /out:bin/LXProofBascule.exe "/lib:$fx\WPF" @refs @embed src\*.cs
    if ($LASTEXITCODE) { throw 'Compilation failed' }
    Write-Output 'Built bin/LXProofBascule.exe'
} finally { Pop-Location }
