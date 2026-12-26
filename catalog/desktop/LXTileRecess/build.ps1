[CmdletBinding()]
param()
$ErrorActionPreference='Stop'
if ([Threading.Thread]::CurrentThread.ApartmentState -ne 'STA'){throw 'Run PowerShell with -STA.'}
$bin=Join-Path $PSScriptRoot 'bin'
[void][IO.Directory]::CreateDirectory($bin)
$fx=Join-Path $env:windir 'Microsoft.NET\Framework64\v4.0.30319'
Add-Type -AssemblyName PresentationCore,PresentationFramework,WindowsBase
[xml]$art=Get-Content -LiteralPath "$PSScriptRoot\icon.svg" -Encoding UTF8 -Raw
$ico=Join-Path $bin 'app.ico'
$icons=@(16,24,32,48,64,128,256)
$payload=@()
foreach($side in $icons){
    $v=New-Object Windows.Media.DrawingVisual
    $dc=$v.RenderOpen()
    $dc.PushTransform([Windows.Media.ScaleTransform]::new($side/64.0,$side/64.0))
    foreach($p in $art.svg.path) {
        $brush=[Windows.Media.SolidColorBrush]::new([Windows.Media.ColorConverter]::ConvertFromString($p.fill))
        $dc.DrawGeometry($brush,$null,[Windows.Media.Geometry]::Parse($p.d))
    }
    $dc.Pop()
    $dc.Close()
    $render=[Windows.Media.Imaging.RenderTargetBitmap]::new($side,$side,96,96,[Windows.Media.PixelFormats]::Pbgra32)
    $render.Render($v)
    $memory=New-Object IO.MemoryStream
    $encoder=New-Object Windows.Media.Imaging.PngBitmapEncoder
    $encoder.Frames.Add([Windows.Media.Imaging.BitmapFrame]::Create($render))
    $encoder.Save($memory)
    $payload+=,($memory.ToArray())
    $memory.Dispose()
}
$w=[IO.BinaryWriter]::new([IO.File]::Create($ico))
try {
    $w.Write([uint16]0)
    $w.Write([uint16]1)
    $w.Write([uint16]$icons.Count)
    $offset=6+16*$icons.Count
    for($index=0;$index -lt $icons.Count;$index++){
        $side=$icons[$index]%256
        $w.Write([byte]$side)
        $w.Write([byte]$side)
        $w.Write([uint16]0)
        $w.Write([uint16]1)
        $w.Write([uint16]32)
        $w.Write([int]$payload[$index].Length)
        $w.Write([int]$offset)
        $offset+=$payload[$index].Length
    }
    foreach($png in $payload){$w.Write([byte[]]$png)}
} finally {$w.Dispose()}
$src=Join-Path $PSScriptRoot 'src'
$out=Join-Path $bin 'LXTileRecess.exe'
$files=@(Get-ChildItem -LiteralPath $src -Filter '*.cs' -File | Sort-Object Name | ForEach-Object {$_.FullName})
& "$fx\csc.exe" /nologo /target:winexe /platform:x64 /codepage:65001 /optimize+ /warnaserror "/out:$out" "/win32icon:$ico" "/win32manifest:$src\app.manifest" "/resource:$ico,icon" "/resource:$src\messages.json,messages" "/resource:$src\Theme.xaml,theme" "/lib:$fx\WPF" /r:WindowsBase.dll,PresentationCore.dll,PresentationFramework.dll,System.Xaml.dll,System.Drawing.dll,System.Web.Extensions.dll $files
if($LASTEXITCODE){throw 'Build failed'}
Write-Output "Built $out"
