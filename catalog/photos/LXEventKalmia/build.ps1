param([string]$Output = "$PSScriptRoot/out")
$ErrorActionPreference='Stop'
$Output=[IO.Path]::GetFullPath($Output)
New-Item -ItemType Directory -Path $Output -Force | Out-Null
Add-Type -AssemblyName PresentationCore,WindowsBase,PresentationFramework
# Translate only the project's fixed rectangle and path definitions to ICO frames.
[xml]$art = Get-Content "$PSScriptRoot/assets/icon.svg" -Raw
$frames = foreach($size in 16,32,48,64,128,256){
    $v = New-Object System.Windows.Media.DrawingVisual
    $dc = $v.RenderOpen()
    $dc.PushTransform([Windows.Media.ScaleTransform]::new($size/64,$size/64))
    $dc.DrawRoundedRectangle([Windows.Media.Brush]$art.svg.rect.fill,$null,[Windows.Rect]::new(0,0,64,64),15,15)
    foreach($p in $art.svg.path){$dc.DrawGeometry([Windows.Media.Brush]$p.fill,$null,[Windows.Media.Geometry]::Parse($p.d))}
    $dc.Pop()
    $dc.Close()
    $bmp=[Windows.Media.Imaging.RenderTargetBitmap]::new($size,$size,96,96,[Windows.Media.PixelFormats]::Pbgra32)
    $bmp.Render($v)
    $png=New-Object System.Windows.Media.Imaging.PngBitmapEncoder
    $png.Frames.Add([Windows.Media.Imaging.BitmapFrame]::Create($bmp))
    $ms=New-Object IO.MemoryStream
    $png.Save($ms)
    [pscustomobject]@{ Size=$size; Bytes=$ms.ToArray() }
    $ms.Dispose()
}
[IO.File]::WriteAllBytes("$Output/Mark.png",$frames[4].Bytes)
$ico=[IO.BinaryWriter]::new([IO.File]::Create("$Output/icon.ico"))
try {
    $ico.Write([int]65536)
    $ico.Write([uint16]$frames.Count)
    $offset=6+16*$frames.Count
    foreach($fr in $frames){
        $ico.Write([int](($fr.Size%256)*257))
        $ico.Write([int]2097153)
        $ico.Write([int]$fr.Bytes.Length)
        $ico.Write([int]$offset)
        $offset+=$fr.Bytes.Length
    }
    foreach($fr in $frames){$ico.Write([byte[]]$fr.Bytes)}
} finally { $ico.Dispose() }
$fw="$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319"
$refs='PresentationFramework','PresentationCore','WindowsBase'|ForEach-Object {"/r:$fw\WPF\$_.dll"}
$resources=Get-ChildItem "$PSScriptRoot/src" -File | Where-Object Extension -in '.xaml','.tsv' | ForEach-Object {"/resource:$($_.FullName),$($_.Name)"}
& "$fw/csc.exe" /nologo /utf8output /codepage:65001 /target:winexe /optimize+ /platform:x64 /warnaserror+ @refs /r:System.Xaml.dll /r:System.Windows.Forms.dll /r:System.Drawing.dll "/resource:$PSScriptRoot/LICENSE,LICENSE" "/win32icon:$Output/icon.ico" "/resource:$Output/Mark.png,Mark.png" @resources "/out:$Output/LXEventKalmia.exe" "$PSScriptRoot\src\*.cs"
if ($LASTEXITCODE) { throw "Compilation failed" }
