[CmdletBinding()]
param()
$ErrorActionPreference='Stop'
$fw = Join-Path $env:windir 'Microsoft.NET\Framework64\v4.0.30319'
if (!(Test-Path "$fw\csc.exe")) {throw 'The 64-bit .NET Framework compiler was not found.'}
if ([Threading.Thread]::CurrentThread.ApartmentState -ne 'STA') {throw 'Run Windows PowerShell with -STA.'}
$bin=Join-Path $PSScriptRoot 'bin'
[IO.Directory]::CreateDirectory($bin) | Out-Null
Add-Type -AssemblyName PresentationCore,WindowsBase
[xml]$svg=Get-Content "$PSScriptRoot\icon.svg" -Raw -Encoding UTF8
# Render the original flat paths at each shell icon size. No external converter.
$sizes=@(16,24,32,48,64,128,256)
$images=@()
foreach ($size in $sizes) {
    $visual=New-Object Windows.Media.DrawingVisual
    $draw=$visual.RenderOpen()
    $draw.PushTransform([Windows.Media.ScaleTransform]::new($size/64,$size/64))
    foreach ($route in $svg.svg.path) {
        $brush=[Windows.Media.BrushConverter]::new().ConvertFromString($route.fill)
        $draw.DrawGeometry($brush,$null,[Windows.Media.Geometry]::Parse($route.d))
    }
    $draw.Pop()
    $draw.Close()
    $bmp=[Windows.Media.Imaging.RenderTargetBitmap]::new($size,$size,96,96,[Windows.Media.PixelFormats]::Pbgra32)
    $bmp.Render($visual)
    $enc=[Windows.Media.Imaging.PngBitmapEncoder]::new()
    $enc.Frames.Add([Windows.Media.Imaging.BitmapFrame]::Create($bmp))
    $stream=New-Object IO.MemoryStream
    $enc.Save($stream)
    $images+=,($stream.ToArray())
    $stream.Dispose()
}
$ico=Join-Path $bin 'app.ico'
$writer=[IO.BinaryWriter]::new([IO.File]::Create($ico))
try {
    $writer.Write([uint16]0)
    $writer.Write([uint16]1)
    $writer.Write([uint16]$sizes.Count)
    $offset=6+16*$sizes.Count
    for ($i=0;$i -lt $sizes.Count;$i++) {
        $writer.Write([byte]($sizes[$i]%256))
        $writer.Write([byte]($sizes[$i]%256))
        $writer.Write([uint16]0)
        $writer.Write([uint16]1)
        $writer.Write([uint16]32)
        $writer.Write([uint32]$images[$i].Length)
        $writer.Write([uint32]$offset)
        $offset+=$images[$i].Length
    }
    foreach ($image in $images) {$writer.Write([byte[]]$image)}
} finally {$writer.Dispose()}
$refs=@('PresentationCore','PresentationFramework','WindowsBase') | ForEach-Object {"/r:$fw\WPF\$_.dll"}
$source=Get-ChildItem -LiteralPath "$PSScriptRoot\src" -Filter '*.cs' | Sort-Object Name | ForEach-Object {$_.FullName}
$out=Join-Path $bin 'LXFrameCensus.exe'
& "$fw\csc.exe" /nologo /target:winexe /optimize+ /warnaserror /platform:x64 /codepage:65001 "/win32icon:$ico" "/resource:$PSScriptRoot\icon.svg,icon.svg" "/resource:$PSScriptRoot\src\Style.xaml,Style.xaml" /r:System.Xaml.dll /r:System.Windows.Forms.dll /r:System.Xml.dll @refs "/out:$out" @source
if ($LASTEXITCODE) {throw 'Build failed.'}
Write-Output "Built $out"
