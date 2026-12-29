param([string]$Exe=(Join-Path $PSScriptRoot 'LXTurnPip.exe'))
$ErrorActionPreference = 'Stop'
$Exe = [IO.Path]::GetFullPath($Exe)
$fx = Join-Path $env:windir 'Microsoft.NET\Framework64\v4.0.30319'
Add-Type -AssemblyName System.Drawing
function New-AppIcon([string]$path) {
    $sizes=16,24,32,48,64,128,256
    $images = New-Object Collections.ArrayList
    foreach ($size in $sizes) {
        $bmp = New-Object Drawing.Bitmap $size,$size
        $g = [Drawing.Graphics]::FromImage($bmp)
        $g.SmoothingMode='AntiAlias'
        $g.ScaleTransform(($size/256.0),($size/256.0))
        $shape=New-Object Drawing.Drawing2D.GraphicsPath
        $shape.AddArc(6,6,124,124,180,90)
        $shape.AddArc(126,6,124,124,270,90)
        $shape.AddArc(126,126,124,124,0,90)
        $shape.AddArc(6,126,124,124,90,90)
        $shape.CloseFigure()
        $ink=New-Object Drawing.SolidBrush ([Drawing.ColorTranslator]::FromHtml('#10263b'))
        $g.FillPath($ink,$shape)
        $ink.Color=[Drawing.ColorTranslator]::FromHtml('#94b4ff')
        $g.FillEllipse($ink,172,50,40,40)
        $pen=New-Object Drawing.Pen ([Drawing.ColorTranslator]::FromHtml('#64f2c4')),19
        $pen.StartCap='Round'; $pen.EndCap='Round'; $pen.LineJoin='Round'
        $g.DrawLines($pen,[Drawing.Point[]]@('34,136','76,136','101,65','139,193','164,115','178,136','215,136'))
        $s=New-Object IO.MemoryStream
        $bmp.Save($s,[Drawing.Imaging.ImageFormat]::Png)
        [void]$images.Add($s.ToArray())
        foreach($obj in $s,$g,$bmp,$pen,$shape,$ink){$obj.Dispose()}
    }
    $bin=New-Object IO.BinaryWriter ([IO.File]::Create($path))
    try {
        $bin.Write([int16]0); $bin.Write([int16]1); $bin.Write([int16]$sizes.Count)
        $offset=6+16*$sizes.Count
        for($i=0;$i -lt $sizes.Count;$i++){
            $n=[byte]($sizes[$i]%256)
            $bin.Write($n);$bin.Write($n);$bin.Write([int16]0)
            $bin.Write([int16]1);$bin.Write([int16]32)
            $bin.Write([int]$images[$i].Length);$bin.Write([int]$offset)
            $offset+=$images[$i].Length
        }
        foreach ($im in $images){$bin.Write([byte[]]$im)}
    } finally {$bin.Dispose()}
}
$ico=Join-Path ([IO.Path]::GetTempPath()) ('lxturnpip-'+[Guid]::NewGuid().ToString('N')+'.ico')
Push-Location -LiteralPath $PSScriptRoot
try {
    New-AppIcon $ico
    & "$fx\csc.exe" /nologo /target:winexe /platform:x64 /optimize+ /codepage:65001 /warnaserror+ "/out:$Exe" "/win32icon:$ico" /win32manifest:app.manifest /resource:Panel.xaml,Panel.xaml "/r:$fx\WPF\PresentationCore.dll" "/r:$fx\WPF\PresentationFramework.dll" "/r:$fx\WPF\WindowsBase.dll" "/r:$fx\System.Xaml.dll" Main.cs Core.cs Panel.cs
    if ($LASTEXITCODE) { throw 'Build failed' }
    Write-Output 'Built LXTurnPip 0.1.1 x64'
} finally {
    Pop-Location
    if(Test-Path -LiteralPath $ico){Remove-Item -LiteralPath $ico}
}
