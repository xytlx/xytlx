$ErrorActionPreference = 'Stop'
if (-not [Environment]::Is64BitProcess -or [Threading.Thread]::CurrentThread.ApartmentState -ne 'STA') { throw 'Use x64 Windows PowerShell with -STA.' }
Push-Location $PSScriptRoot
try {
    $runtime = Join-Path $env:windir 'Microsoft.NET\Framework64\v4.0.30319'
    Add-Type -AssemblyName PresentationCore, PresentationFramework, WindowsBase
    [void][IO.Directory]::CreateDirectory((Join-Path $PSScriptRoot 'bin'))
    # Only the project's own SVG path subset is used. Emit multi-size PNG icon frames.
    $xml = New-Object Xml.XmlDocument
    $xml.XmlResolver = $null
    $xml.Load((Join-Path $PSScriptRoot 'icon.svg'))
    $sizes = @(16,24,32,48,64,128,256)
    $frames = @()
    foreach ($size in $sizes) {
        $visual = New-Object Windows.Media.DrawingVisual
        $dc = $visual.RenderOpen()
        $dc.PushTransform([Windows.Media.ScaleTransform]::new(($size/64.0),($size/64.0)))
        foreach ($path in $xml.DocumentElement.ChildNodes) {
            $dc.DrawGeometry([Windows.Media.SolidColorBrush]::new([Windows.Media.ColorConverter]::ConvertFromString($path.fill)), $null, [Windows.Media.Geometry]::Parse($path.d))
        }
        $dc.Pop()
        $dc.Close()
        $bmp = [Windows.Media.Imaging.RenderTargetBitmap]::new($size,$size,96,96,[Windows.Media.PixelFormats]::Pbgra32)
        $bmp.Render($visual)
        $enc = New-Object Windows.Media.Imaging.PngBitmapEncoder
        $enc.Frames.Add([Windows.Media.Imaging.BitmapFrame]::Create($bmp))
        $stream = New-Object IO.MemoryStream
        $enc.Save($stream)
        $frames += ,$stream.ToArray()
        $stream.Dispose()
    }
    $ico = [IO.BinaryWriter]::new([IO.File]::Create((Join-Path $PSScriptRoot 'bin\app.ico')))
    try {
        $ico.Write([int16]0); $ico.Write([int16]1); $ico.Write([int16]$sizes.Count)
        $offset = 6 + 16*$sizes.Count
        for ($i=0; $i -lt $sizes.Count; $i++) {
            $s = [byte]($sizes[$i] % 256)
            $ico.Write([byte[]]@($s,$s,0,0,1,0,32,0))
            $ico.Write([int]$frames[$i].Length); $ico.Write([int]$offset)
            $offset += $frames[$i].Length
        }
        foreach ($frame in $frames) { $ico.Write([byte[]]$frame) }
    } finally { $ico.Dispose() }
    & "$runtime\csc.exe" /nologo /target:winexe /platform:x64 /optimize+ /warnaserror /codepage:65001 "/lib:$runtime\WPF" /reference:WindowsBase.dll,PresentationCore.dll,PresentationFramework.dll,System.Xaml.dll /win32icon:bin\app.ico /resource:icon.svg,icon.svg /resource:bin\app.ico,app.ico /out:bin\LXCardWeft.exe Core.cs App.cs
    if ($LASTEXITCODE) { throw 'Compilation failed.' }
    Remove-Item -LiteralPath 'bin\app.ico'
    Write-Output 'Built bin\LXCardWeft.exe'
} finally { Pop-Location }
