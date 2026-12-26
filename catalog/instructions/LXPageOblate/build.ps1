param([string]$Exe = "$PSScriptRoot/.qa/LXPageOblate.exe")
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName PresentationCore,WindowsBase
$fx="$env:windir\Microsoft.NET\Framework64\v4.0.30319"
$out=[IO.Path]::GetFullPath($Exe)
[void][IO.Directory]::CreateDirectory([IO.Path]::GetDirectoryName($out))
$work=Join-Path $PSScriptRoot '.qa'
[void][IO.Directory]::CreateDirectory($work)
$ico=Join-Path $work 'page.ico'
[xml]$svg=Get-Content -Raw -Encoding UTF8 "$PSScriptRoot/icon.svg"
$images=foreach ($side in 16,24,32,48,64,128,256) {
    $visual=[Windows.Media.DrawingVisual]::new()
    $dc=$visual.RenderOpen()
    $dc.PushTransform([Windows.Media.ScaleTransform]::new($side/256.0,$side/256.0))
    foreach ($p in $svg.svg.path) {
        $dc.DrawGeometry([Windows.Media.BrushConverter]::new().ConvertFromString($p.fill),$null,[Windows.Media.Geometry]::Parse($p.d))
    }
    $dc.Close()
    $bitmap=[Windows.Media.Imaging.RenderTargetBitmap]::new($side,$side,96,96,[Windows.Media.PixelFormats]::Pbgra32)
    $bitmap.Render($visual)
    $encoder=[Windows.Media.Imaging.PngBitmapEncoder]::new()
    $encoder.Frames.Add([Windows.Media.Imaging.BitmapFrame]::Create($bitmap))
    $buffer=[IO.MemoryStream]::new()
    $encoder.Save($buffer)
    @{bytes=$buffer.ToArray();size=$side}
}
$writer=[IO.BinaryWriter]::new([IO.File]::Create($ico))
try {
    $writer.Write([int16]0); $writer.Write([int16]1); $writer.Write([int16]$images.Length)
    $offset=6+16*$images.Length
    foreach ($im in $images){
        $writer.Write([byte]($im.size%256));$writer.Write([byte]($im.size%256))
        $writer.Write([int16]0);$writer.Write([int16]1);$writer.Write([int16]32)
        $writer.Write([int]$im.bytes.Length);$writer.Write([int]$offset)
        $offset+=$im.bytes.Length
    }
    foreach ($im in $images){ $writer.Write([byte[]]$im.bytes) }
} finally { $writer.Dispose() }
$refs=foreach($ref in 'WPF\PresentationFramework','WPF\PresentationCore','WPF\WindowsBase','System.Xaml','System.Drawing','System.IO.Compression','System.Runtime.WindowsRuntime','System.Runtime','System.Runtime.InteropServices.WindowsRuntime','System.Threading.Tasks'){
    "/r:$fx\$ref.dll"
}
$winmd=foreach($unit in 'Foundation','Data','Storage','Graphics','UI'){ "/r:$env:windir\System32\WinMetadata\Windows.$unit.winmd" }
[string[]]$resources=foreach ($x in Get-ChildItem "$PSScriptRoot/src/*.xaml"){ "/resource:$($x.FullName),$($x.Name)" }
$src=(Get-ChildItem "$PSScriptRoot/src/*.cs").FullName
& "$fx\csc.exe" /nologo /target:winexe /platform:x64 /optimize+ /debug- /codepage:65001 "/win32icon:$ico" "/out:$out" @winmd @refs @resources @src
if ($LASTEXITCODE) {throw 'Build failed'}
Write-Output "Built $out"
