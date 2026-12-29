# Run on Windows x64 with the .NET Framework 4.8 C# compiler.
param([Parameter(Mandatory=$true)][string]$PythonZip, [string]$OutDir="$PSScriptRoot\build")
$ErrorActionPreference='Stop'
$hash='52B9775FE08EB7344068FB2EA161482CD78FDCCBBE921603271CD60AAAEC5964'
if ((Get-FileHash -LiteralPath $PythonZip).Hash -ne $hash){throw 'Use the official CPython 3.14.11 Windows x64 embeddable ZIP.'}
Add-Type -AssemblyName System.IO.Compression.FileSystem,System.Drawing
$stage=Join-Path $OutDir ([guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path "$stage\py" -Force | Out-Null
$zip=[IO.Compression.ZipFile]::OpenRead((Resolve-Path $PythonZip))
try {
    foreach($file in 'python.exe','python314.dll','python314._pth','python314.zip','unicodedata.pyd','LICENSE.txt'){
        [IO.Compression.ZipFileExtensions]::ExtractToFile($zip.GetEntry($file),"$stage\py\$file")
    }
}finally{$zip.Dispose()}
Copy-Item -LiteralPath "$PSScriptRoot\bridge.py","$PSScriptRoot\engine.py" -Destination "$stage\py"
[IO.Compression.ZipFile]::CreateFromDirectory("$stage\py","$stage\payload.zip")
$bmp=[Drawing.Bitmap]::new(256,256)
$g=[Drawing.Graphics]::FromImage($bmp)
$g.SmoothingMode='AntiAlias'
$g.ScaleTransform(4,4)
$path=[Drawing.Drawing2D.GraphicsPath]::new()
$path.AddArc(1,1,32,32,180,90)
$path.AddArc(31,1,32,32,270,90)
$path.AddArc(31,31,32,32,0,90)
$path.AddArc(1,31,32,32,90,90)
$path.CloseFigure()
function New-IconBrush([string]$Color){[Drawing.SolidBrush]::new([Drawing.ColorTranslator]::FromHtml($Color))}
$g.FillPath((New-IconBrush '#132c58'),$path)
$teal=New-IconBrush '#49ebc8'
$pen=[Drawing.Pen]::new($teal,5)
$g.DrawLine($pen,17,18,17,35)
$g.DrawBezier($pen,17,35,17,45,21,49,31,49)
$g.DrawLine($pen,31,49,46,49)
$g.DrawLine($pen,17,35,42,16)
$g.DrawLine($pen,31,49,46,34)
$g.FillEllipse([Drawing.Brushes]::White,11,11,12,12)
$g.FillEllipse($teal,38,9,12,12)
$g.FillEllipse((New-IconBrush '#98bdff'),42,26,12,12)
$g.FillEllipse([Drawing.Brushes]::White,41,43,12,12)
$g.Dispose()
$stream=[IO.MemoryStream]::new()
$bmp.Save($stream,[Drawing.Imaging.ImageFormat]::Png)
$bmp.Dispose()
$bytes=$stream.ToArray()
$ico=[IO.BinaryWriter]::new([IO.File]::Create("$stage\elm.ico"))
$ico.Write([byte[]](0,0,1,0,1,0,0,0,0,0,1,0,32,0))
$ico.Write([int]$bytes.Length)
$ico.Write([int]22)
$ico.Write($bytes)
$ico.Close()
$notice=(Get-Content -LiteralPath "$PSScriptRoot\LICENSE" -Raw -Encoding UTF8)+"`r`n"+(Get-Content -LiteralPath "$PSScriptRoot\RIGHTS.md" -Raw -Encoding UTF8)+"`r`n"+(Get-Content -LiteralPath "$stage\py\LICENSE.txt" -Raw -Encoding UTF8)
[IO.File]::WriteAllText("$stage\notices.txt",$notice,[Text.UTF8Encoding]::new($false))
$fx="$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319"
$refs=@('PresentationCore','PresentationFramework','WindowsBase')|ForEach-Object{"/r:$fx\WPF\$_.dll"}
& "$fx\csc.exe" /nologo /target:winexe /platform:x64 /optimize+ /codepage:65001 $refs /r:System.Drawing.dll /r:System.Xaml.dll /r:System.Web.Extensions.dll /r:System.Windows.Forms.dll /r:System.IO.Compression.dll /r:System.IO.Compression.FileSystem.dll "/win32icon:$stage\elm.ico" "/resource:$stage\payload.zip,engine" "/resource:$PSScriptRoot\desktop\Main.xaml,layout" "/resource:$PSScriptRoot\desktop\messages.json,labels" "/resource:$stage\notices.txt,notices" "/out:$OutDir\LXReachElm.exe" "$PSScriptRoot\desktop\*.cs"
if($LASTEXITCODE){throw 'Build failed'}

