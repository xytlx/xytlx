param([string]$Output = (Join-Path $PSScriptRoot 'dist'))
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName PresentationFramework,PresentationCore,WindowsBase
$fw = "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319"
$wpf = Join-Path $fw WPF
New-Item -ItemType Directory -Path $Output -Force | Out-Null
$Output = (Resolve-Path $Output).Path
$asset = Join-Path $Output 'icon.png'
$ico = Join-Path $Output 'icon.ico'
[xml]$doc = Get-Content "$PSScriptRoot/art/icon.svg" -Raw -Encoding UTF8
$visual = [System.Windows.Media.DrawingVisual]::new()
$ctx = $visual.RenderOpen()
$ctx.PushTransform([System.Windows.Media.ScaleTransform]::new(4,4))
foreach ($path in $doc.svg.path) {
    $brush = [System.Windows.Media.BrushConverter]::new().ConvertFromString($path.fill)
    $ctx.DrawGeometry($brush,$null,[System.Windows.Media.Geometry]::Parse($path.d))
}
$ctx.Pop()
$ctx.Close()
$img = [System.Windows.Media.Imaging.RenderTargetBitmap]::new(256,256,96,96,[System.Windows.Media.PixelFormats]::Pbgra32)
$img.Render($visual)
$png = [System.Windows.Media.Imaging.PngBitmapEncoder]::new()
$png.Frames.Add([System.Windows.Media.Imaging.BitmapFrame]::Create($img))
$buf = [IO.MemoryStream]::new()
$png.Save($buf)
[IO.File]::WriteAllBytes($asset,$buf.ToArray())
$header = [byte[]](0,0,1,0,1,0,0,0,0,0,1,0,32,0) + [BitConverter]::GetBytes([int]$buf.Length) + [byte[]](22,0,0,0)
[IO.File]::WriteAllBytes($ico,($header + $buf.ToArray()))
$buf.Dispose()

Push-Location $PSScriptRoot
try {
    & "$fw/csc.exe" /nologo /target:winexe /platform:anycpu /optimize+ /utf8output /codepage:65001 /debug- `
        "/out:$Output/LXPinLupine.exe" "/win32icon:$ico" "/resource:$asset,icon.png" `
        /resource:LICENSE,LICENSE /resource:RIGHTS.md,RIGHTS.md /resource:worker.py,worker.py /resource:Main.xaml,Main.xaml /resource:messages.json,messages.json `
        "/reference:$wpf/PresentationFramework.dll" "/reference:$wpf/PresentationCore.dll" `
        "/reference:$wpf/WindowsBase.dll" /reference:System.Xaml.dll /reference:System.Web.Extensions.dll `
        /reference:System.Windows.Forms.dll App.cs
    if ($LASTEXITCODE) { throw "Build failed ($LASTEXITCODE)" }
} finally { Pop-Location }
