[CmdletBinding()]
param()
$ErrorActionPreference='Stop'
if (![Environment]::Is64BitProcess -or [Threading.Thread]::CurrentThread.ApartmentState -ne 'STA') { throw 'Use 64-bit Windows PowerShell -STA.' }
Add-Type -AssemblyName WindowsBase,PresentationCore,PresentationFramework
$framework=Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319'
$bin=Join-Path $PSScriptRoot 'bin'
[void][IO.Directory]::CreateDirectory($bin)

# Rasterize the paths in our own SVG for the Windows shell icon.
[xml]$svg=Get-Content -Raw -Encoding UTF8 "$PSScriptRoot\icon.svg"
$sizes=@(16,24,32,48,64,128,256)
$frames=@()
foreach ($size in $sizes) {
    $visual=New-Object Windows.Media.DrawingVisual
    $dc=$visual.RenderOpen()
    $dc.PushTransform([Windows.Media.ScaleTransform]::new($size/64.0,$size/64.0))
    foreach ($shape in $svg.svg.path) {
        $dc.DrawGeometry(([Windows.Media.Brush]$shape.fill),$null,[Windows.Media.Geometry]::Parse($shape.d))
    }
    $dc.Pop()
    $dc.Close()
    $bmp=[Windows.Media.Imaging.RenderTargetBitmap]::new($size,$size,96,96,[Windows.Media.PixelFormats]::Pbgra32)
    $bmp.Render($visual)
    $encoder=New-Object Windows.Media.Imaging.PngBitmapEncoder
    $encoder.Frames.Add([Windows.Media.Imaging.BitmapFrame]::Create($bmp))
    $stream=New-Object IO.MemoryStream
    $encoder.Save($stream)
    $frames+=,($stream.ToArray())
    $stream.Dispose()
}
$writer=[IO.BinaryWriter]::new([IO.File]::Create("$bin\app.ico"))
try {
    $writer.Write([uint16]0)
    $writer.Write([uint16]1)
    $writer.Write([uint16]$frames.Length)
    $offset=6+16*$frames.Length
    for ($i=0;$i -lt $frames.Length;$i++) {
        $writer.Write([uint16](($sizes[$i]%256)*257))
        $writer.Write([uint16]0)
        $writer.Write([uint16]1)
        $writer.Write([uint16]32)
        $writer.Write([int]$frames[$i].Length)
        $writer.Write([int]$offset)
        $offset+=$frames[$i].Length
    }
    foreach ($frame in $frames) { $writer.Write([byte[]]$frame) }
} finally { $writer.Close() }

$files=@('Ledger.cs','Engine.cs','Desk.cs','Program.cs')|ForEach-Object {Join-Path $PSScriptRoot "src\$_"}
$flags=@('/nologo','/target:winexe','/platform:x64','/optimize+','/codepage:65001','/warnaserror+',
    "/out:$bin\LXTillFolio.exe","/win32icon:$bin\app.ico","/resource:$bin\app.ico,icon",
    "/resource:$PSScriptRoot\icon.svg,icon.svg","/resource:$PSScriptRoot\src\Desk.xaml,layout",
    "/r:$framework\WPF\PresentationCore.dll","/r:$framework\WPF\PresentationFramework.dll",
    "/r:$framework\WPF\WindowsBase.dll",'/r:System.Xaml.dll')
& "$framework\csc.exe" @flags @files
if ($LASTEXITCODE) { throw 'Compilation failed.' }
Write-Output "Built $bin\LXTillFolio.exe"
