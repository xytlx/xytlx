$ErrorActionPreference = 'Stop'
if (-not [Environment]::Is64BitProcess -or [Threading.Thread]::CurrentThread.ApartmentState -ne 'STA') {
    throw 'Run with 64-bit Windows PowerShell -STA.'
}
Push-Location $PSScriptRoot
try {
    Add-Type -AssemblyName PresentationCore,PresentationFramework,WindowsBase
    $out = [IO.Directory]::CreateDirectory((Join-Path $PSScriptRoot 'bin')).FullName
    # Rasterize the filled geometry in our own SVG at each shell icon size.
    [xml]$svg = Get-Content -Raw -LiteralPath icon.svg
    $sizes = 16,24,32,48,64,128,256
    $offset = 6 + 16 * $sizes.Length
    $frames = @()
    $writer = [IO.BinaryWriter]::new([IO.File]::Create("$out\frame.ico"))
    try {
        foreach ($word in 0,1,$sizes.Length) { $writer.Write([uint16]$word) }
        foreach ($n in $sizes) {
            $visual = [Windows.Media.DrawingVisual]::new()
            $draw = $visual.RenderOpen()
            $draw.PushTransform([Windows.Media.ScaleTransform]::new($n/64.0,$n/64.0))
            foreach ($path in $svg.svg.path) {
                $draw.DrawGeometry([Windows.Media.BrushConverter]::new().ConvertFromString($path.fill),$null,
                                    [Windows.Media.Geometry]::Parse($path.d))
            }
            $draw.Pop()
            $draw.Close()
            $bmp = [Windows.Media.Imaging.RenderTargetBitmap]::new($n,$n,96,96,[Windows.Media.PixelFormats]::Pbgra32)
            $bmp.Render($visual)
            $enc = [Windows.Media.Imaging.PngBitmapEncoder]::new()
            $enc.Frames.Add([Windows.Media.Imaging.BitmapFrame]::Create($bmp))
            $data = [IO.MemoryStream]::new()
            $enc.Save($data)
            $frames += ,$data.ToArray()
            $writer.Write([byte]($n % 256))
            $writer.Write([byte]($n % 256))
            $writer.Write([uint16]0)
            $writer.Write([uint16]1)
            $writer.Write([uint16]32)
            $writer.Write([int]$data.Length)
            $writer.Write([int]$offset)
            $offset += $data.Length
            $data.Dispose()
        }
        foreach ($frame in $frames) { $writer.Write([byte[]]$frame) }
    } finally { $writer.Dispose() }
    $fx = Join-Path $env:windir 'Microsoft.NET\Framework64\v4.0.30319'
    $refs = 'System.dll','System.Core.dll','System.Drawing.dll','System.Windows.Forms.dll','System.Xaml.dll',
            'System.Web.Extensions.dll','WPF\PresentationCore.dll','WPF\PresentationFramework.dll','WPF\WindowsBase.dll'
    $arguments = @($refs | ForEach-Object { '/r:' + (Join-Path $fx $_) })
    & "$fx\csc.exe" /nologo /utf8output /target:winexe /platform:x64 /optimize+ /codepage:65001 /warnaserror+ /debug- /win32manifest:app.manifest /win32icon:bin\frame.ico /resource:bin\frame.ico,frame.ico /resource:src\Main.xaml,Main.xaml /resource:src\messages.json,messages.json /out:bin\LXCursorFrame.exe @arguments src\App.cs src\Capture.cs src\Overlay.cs
    if ($LASTEXITCODE) { throw 'Build failed.' }
    Write-Output 'Built bin\LXCursorFrame.exe'
} finally { Pop-Location }
