param([string]$Exe = "$PSScriptRoot/../.qa/LXPageOblate.exe", [string]$Screens, [switch]$CoreOnly)
$ErrorActionPreference = 'Stop'
function Assert-True($value,[string]$why) { if (!$value) { throw $why } }
function Assert-Rejected([scriptblock]$action,[string]$code) {
    try { & $action | Out-Null } catch {
        $e=$_.Exception.GetBaseException()
        if ($e.Message -eq $code -or ($code -eq 'cancel' -and $e -is [OperationCanceledException])) {return}
        throw
    }
    throw "Accepted a rejected case ($code)"
}
Add-Type -AssemblyName PresentationFramework,PresentationCore,System.IO.Compression.FileSystem,System.IO.Compression
$exePath = (Resolve-Path -LiteralPath $Exe).ProviderPath
$assembly = [Reflection.Assembly]::LoadFrom($exePath)
Assert-True ($assembly.GetName().Version -eq [Version]'0.1.1.0') 'Version mismatch'
$dir=Join-Path ([IO.Path]::GetTempPath()) ('page-test-'+[Guid]::NewGuid().ToString('N'))
[void][IO.Directory]::CreateDirectory($dir)
$none=[Threading.CancellationToken]::None
try {
    $source=Join-Path $dir 'Estuary [test].pdf'
    $data=[PagePack.Sample]::Build()
    [IO.File]::WriteAllBytes($source,$data)
    $original=(Get-FileHash -LiteralPath $source).Hash
    $doc=[PagePack.Book]::Open($source,$none)
    Assert-True ($doc.Count -eq 12) 'Expected 12 pages'
    $thumb=$doc.Render(2,360,$none)
    Assert-True ($thumb[0] -eq 137 -and $thumb[1] -eq 80) 'Missing PNG signature'
    $raw=[Text.Encoding]::ASCII.GetString($data)
    foreach ($pair in @(
        @('invalid','bad pdf'), @('invalid',$raw.Substring(0,$raw.Length-15)),
        @('protected',$raw.Replace('trailer'+"$([char]10)"+'<<','trailer'+"$([char]10)"+'<< /Encrypt 8 0 R ')),
        @('large',$raw.Replace('/MediaBox [0 0 480 600]','/MediaBox [0 0 9999 99]'))
    )){
        Assert-Rejected { [PagePack.Book]::Read([Text.Encoding]::ASCII.GetBytes($pair[1]),'test.pdf',$none) } $pair[0]
    }
    Assert-True (([PagePack.Picks]::Parse('8, 1-3, 6',12) -join ',') -eq '1,2,3,6,8') 'Original order'
    Assert-True (([PagePack.Picks]::Parse('2-11/3, 12',12) -join ',') -eq '2,5,8,11,12') 'Step selection'
    foreach($range in '','1-3,3-5','2,2','-2','4-3','1-13','0','2,','3.4','1,,2','2-6/0','1-12/3,4','1-7/-1','1-2/9999999999','4e1'){
        Assert-Rejected { [PagePack.Picks]::Parse($range,12) } 'range'
    }
    $output=Join-Path $dir 'pages.zip'
    $q='![literal](https://example.invalid) <img> & question'
    [PagePack.Pack]::Write($doc,'6,2-3',1200,$q,$false,$output,$none,$null)
    $zip=[IO.Compression.ZipFile]::OpenRead($output)
    try {
        Assert-True (($zip.Entries.FullName -join ',') -eq 'page-002.png,page-003.png,page-006.png,index.md') 'Wrong archive names'
        $stream=$zip.GetEntry('index.md').Open()
        $reader=[IO.StreamReader]::new($stream); $md=$reader.ReadToEnd();$reader.Dispose()
        Assert-True ($md.Contains('    '+$q) -and !$md.Contains($dir) -and $md.Contains('Estuary [test].pdf')) 'Literal question or filename'
        Assert-True ($md -match '(?s)Page 2.*page-002.png.*Page 3.*page-003.png.*Page 6.*page-006.png') 'Wrong citations'
        foreach($n in 2,3,6){
            $stream=$zip.GetEntry(('page-{0:D3}.png' -f $n)).Open()
            $buf=[IO.MemoryStream]::new(); $stream.CopyTo($buf);$stream.Dispose()
            $image=[Windows.Media.Imaging.BitmapFrame]::Create([IO.MemoryStream]::new($buf.ToArray()))
            Assert-True ($image.PixelHeight -eq 1200 -and $image.PixelWidth -eq 960) "Dimensions $($image.PixelWidth) x $($image.PixelHeight)"
            Assert-True ([Linq.Enumerable]::SequenceEqual($buf.ToArray(),$doc.Render($n,1200,$none))) 'Different page rendered'
        }
    } finally { $zip.Dispose() }
    $old=(Get-FileHash $output).Hash
    Assert-Rejected { [PagePack.Pack]::Write($doc,'2',1200,'',$false,$output,$none,$null) } 'exists'
    Assert-True ($old -eq (Get-FileHash $output).Hash) 'Destination modified'
    $cts=[Threading.CancellationTokenSource]::new()
    $stop=[Action[int]]{param($i) $cts.Cancel()}
    Assert-Rejected { [PagePack.Pack]::Write($doc,'2-5',1200,'',$true,"$dir/cancel.zip",$cts.Token,$stop) } 'cancel'
    Assert-True ((Get-ChildItem -LiteralPath $dir -Force).Count -eq 2) 'Partial files left'
    Assert-True ((Get-FileHash -LiteralPath $source).Hash -eq $original) 'Source modified'
    $doc.Dispose()
    Write-Output 'PASS PDF validation, real rendering, selection, dimensions, ZIP, citations, cancellation and collisions'
    if (!$CoreOnly) { . "$PSScriptRoot/window.ps1" }
} finally {
    if ((Split-Path $dir -Leaf) -match '^page-test-[a-f0-9]{32}$' -and ([IO.DirectoryInfo]$dir).Parent.FullName -eq ([IO.DirectoryInfo][IO.Path]::GetTempPath()).FullName.TrimEnd([char]92)) {
        Remove-Item -LiteralPath $dir -Recurse -Force
    }
}
