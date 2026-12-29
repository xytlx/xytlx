param([string]$Out=(Join-Path $PSScriptRoot 'build'))
$ErrorActionPreference='Stop'
$Out=[IO.Path]::GetFullPath($Out)
[void][IO.Directory]::CreateDirectory($Out)
$net="$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319"
$src=Join-Path $PSScriptRoot src
Add-Type -AssemblyName System.Drawing
# Rasterize the four corners and play mark from src/icon.svg at each shell size.
function New-FrameMark([int]$size) {
    $b=[Drawing.Bitmap]::new($size,$size)
    $g=[Drawing.Graphics]::FromImage($b)
    $g.SmoothingMode='AntiAlias'
    $g.ScaleTransform(($size/64),($size/64))
    $shape=[Drawing.Drawing2D.GraphicsPath]::new()
    $shape.AddArc(1,1,30,30,180,90)
    $shape.AddArc(33,1,30,30,270,90)
    $shape.AddArc(33,33,30,30,0,90)
    $shape.AddArc(1,33,30,30,90,90)
    $shape.CloseFigure()
    $ink=[Drawing.SolidBrush]::new([Drawing.ColorTranslator]::FromHtml('#152640'))
    $g.FillPath($ink,$shape)
    $shape.Dispose()
    $ink.Dispose()
    foreach($color in '#59EACB','#87ADFF'){
        $pen=[Drawing.Pen]::new([Drawing.ColorTranslator]::FromHtml($color),5)
        $pen.StartCap='Round'
        $pen.EndCap='Round'
        $pen.LineJoin='Round'
        foreach($x in 14,50){
            $y=if(($x -eq 14) -eq ($color -eq '#59EACB')){13}else{51}
            $xx=if($x -eq 14){25}else{39}
            $yy=if($y -eq 13){25}else{39}
            $g.DrawLines($pen,[Drawing.Point[]]@([Drawing.Point]::new($xx,$y),[Drawing.Point]::new($x,$y),[Drawing.Point]::new($x,$yy)))
        }
        $pen.Dispose()
    }
    $g.FillPolygon([Drawing.Brushes]::White,[Drawing.Point[]]@([Drawing.Point]::new(26,21),[Drawing.Point]::new(43,32),[Drawing.Point]::new(26,43)))
    $g.Dispose()
    $buf=[IO.MemoryStream]::new()
    $b.Save($buf,[Drawing.Imaging.ImageFormat]::Png)
    $b.Dispose()
    $bytes=$buf.ToArray()
    $buf.Dispose()
    return ,$bytes
}
$icon=Join-Path $Out mark.ico
$w=[IO.BinaryWriter]::new([IO.File]::Create($icon))
try {
    $sizes=@(16,24,32,48,64,128,256)
    $w.Write([int]65536)
    $w.Write([uint16]$sizes.Count)
    $offset=6+16*$sizes.Count
    $images=@{}
    foreach($n in $sizes){
        $images[$n]=New-FrameMark $n
        $w.Write([int](($n%256)*257))
        $w.Write([uint16]1)
        $w.Write([uint16]32)
        $w.Write([int]$images[$n].Length)
        $w.Write([int]$offset)
        $offset+=$images[$n].Length
    }
    foreach($n in $sizes){$w.Write([byte[]]$images[$n])}
} finally {$w.Dispose()}
$files=(Get-ChildItem "$src\*.cs").FullName
& "$net\csc.exe" /nologo /utf8output /codepage:65001 /optimize+ /platform:x64 /target:winexe /warnaserror+ "/out:$Out\LXFrameDipper.exe" "/win32icon:$icon" "/win32manifest:$src\app.manifest" "/resource:$PSScriptRoot\LICENSE,LICENSE" "/resource:$src\Studio.xaml,Studio.xaml" "/resource:$src\Strings.json,Strings.json" "/lib:$net\WPF" /r:WindowsFormsIntegration.dll,WindowsBase.dll,PresentationCore.dll,PresentationFramework.dll,System.Xaml.dll,System.Drawing.dll,System.Windows.Forms.dll,System.Web.Extensions.dll $files
if($LASTEXITCODE){throw 'Build failed.'}
Write-Output "$Out\LXFrameDipper.exe"
