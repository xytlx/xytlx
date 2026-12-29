param([Parameter(Mandatory=$true)][string]$Exe, [string]$Evidence)
$ErrorActionPreference='Stop'
function Assert-Result($ok,$label) {
    if (!$ok) { throw "FAIL $label" }
    Write-Output "PASS $label"
}
Assert-Result (Test-Path -LiteralPath $Exe -PathType Leaf) 'Standalone executable exists'
Add-Type -AssemblyName PresentationFramework,PresentationCore,WindowsBase,System.Drawing,System.IO.Compression.FileSystem
$asm=[Reflection.Assembly]::LoadFrom((Resolve-Path -LiteralPath $Exe).Path)
Assert-Result ($asm.GetName().Version.ToString() -eq '0.1.1.0' -and $asm.GetName().ProcessorArchitecture -eq 'Amd64') 'x64 version'
$root=Join-Path ([IO.Path]::GetTempPath()) ('Ferry-' + [guid]::NewGuid().ToString('N'))
[void][IO.Directory]::CreateDirectory($root)
if ($Evidence) {
    $Evidence=[IO.Path]::GetFullPath($Evidence)
    [void][IO.Directory]::CreateDirectory($Evidence)
}
function Set-Text($path,$body) { [IO.File]::WriteAllText($path,$body,[Text.UTF8Encoding]::new($false)) }
function New-Plate($path,$sky,$sea) {
    $p=[Drawing.Bitmap]::new(960,320)
    $g=[Drawing.Graphics]::FromImage($p)
    $g.SmoothingMode='AntiAlias'
    $g.Clear([Drawing.ColorTranslator]::FromHtml($sky))
    $g.FillEllipse([Drawing.Brushes]::Cornsilk,612,42,150,150)
    $ink=[Drawing.SolidBrush]::new([Drawing.ColorTranslator]::FromHtml($sea))
    $g.FillRectangle($ink,0,188,960,132)
    $pen=[Drawing.Pen]::new([Drawing.Color]::AntiqueWhite,2)
    for($i=0;$i -lt 16;$i++) {
        $g.DrawLine($pen,(618+$i*3+($i%4)*6),(194+$i*7),(762-$i*3+($i%3)*8),(194+$i*7))
    }
    $g.FillPolygon($ink,[Drawing.Point[]]@('0,128','90,143','140,138','261,176','510,192','0,202'))
    $g.FillPolygon([Drawing.Brushes]::Ivory,[Drawing.Point[]]@('134,141','142,46','164,46','176,150'))
    $g.FillRectangle($ink,139,40,29,15)
    $g.FillRectangle([Drawing.Brushes]::Ivory,147,43,12,8)
    $g.FillPolygon($ink,[Drawing.Point[]]@('133,40','153,23','172,40'))
    $wing=[Drawing.Pen]::new($ink,3)
    foreach($x in 396,451,483) {
        $y=64+($x%39)
        $g.DrawLines($wing,[Drawing.Point[]]@("$($x-16),$y","$x,$($y+8)","$($x+18),$($y-4)"))
    }
    $p.Save($path,[Drawing.Imaging.ImageFormat]::Png)
    $g.Dispose(); $p.Dispose(); $ink.Dispose(); $pen.Dispose(); $wing.Dispose()
}
function Find-Control($key) { $desk.FindName($key) }
function Invoke-Control($key) {
    $b=Find-Control $key
    if (!$b.IsEnabled) {throw "Disabled $key"}
    $b.RaiseEvent([Windows.RoutedEventArgs]::new([Windows.Controls.Button]::ClickEvent))
    $desk.UpdateLayout()
}
function Render-Desk($name,$w=1220,$h=780,$scale=1) {
    $size=[Windows.Size]::new($w,$h)
    $desk.Measure($size)
    $desk.Arrange([Windows.Rect]::new($size))
    $desk.UpdateLayout()
    $bmp=[Windows.Media.Imaging.RenderTargetBitmap]::new($w*$scale,$h*$scale,96*$scale,96*$scale,[Windows.Media.PixelFormats]::Pbgra32)
    $bmp.Render($desk)
    if ($Evidence) {
        $enc=[Windows.Media.Imaging.PngBitmapEncoder]::new()
        $enc.Frames.Add([Windows.Media.Imaging.BitmapFrame]::Create($bmp))
        $s=[IO.File]::Create((Join-Path $Evidence "$name.png"))
        try { $enc.Save($s) } finally { $s.Dispose() }
    }
    foreach ($key in 'English','Chinese','Export','Add','Title','Chapters','Up','Down','Remove') {
        $u=Find-Control $key
        $pos=$u.TranslatePoint([Windows.Point]::new(0,0),$desk)
        if ($u.ActualWidth -lt 20 -or $u.ActualHeight -lt 18 -or $pos.X -lt -1 -or $pos.Y -lt -1 -or $pos.X+$u.ActualWidth -gt $w+1 -or $pos.Y+$u.ActualHeight -gt $h+1) {throw "Out of bounds $name $key $pos"}
    }
}
function Read-Part($name) {
    $s=[IO.StreamReader]::new($zip.GetEntry($name).Open())
    try { $s.ReadToEnd() } finally { $s.Dispose() }
}
try {
    $prefs=Join-Path $root 'language'
    $desk=[Ferry.Desk]::new($prefs)
    Render-Desk startCompact 720 450 2
    Render-Desk en
    Assert-Result (!$desk.Zh -and !(Find-Control Export).IsEnabled) 'Empty English start'
    $a=Join-Path $root 'north\潮线.md'; $b=Join-Path $root 'south\航标.md'
    $c=Join-Path $root 'Lights.md'
    foreach($dir in 'north','south'){[void][IO.Directory]::CreateDirectory((Join-Path $root $dir))}
    New-Plate "$root\north\海.png" '#E6B677' '#23546A'
    New-Plate "$root\south\海.png" '#9CBFBF' '#19374A'
    $one="# Along the tide

The first light reached the water before it found the houses. We followed the brass markers along the shore.

![A lighthouse at dawn](海.png)

## The crossing

Beyond the dunes, a line of **white sails** pointed toward the sound. The next turn is marked on [the southern chart](../south/航标.md#灯塔-1)."
    Set-Text $a $one
    Set-Text $b "# Along the tide
## 灯塔
South coast
![Night](海.png)
## 灯塔
Beacon two. [Return](../north/潮线.md#the-crossing)"
    Set-Text $c '# Lights at sea
![Missing](gone.png)
[Bad](north/潮线.md#oops)
[Lost](other.md)
$$x^2$$
<script>alert(0)</script>'
    $drop=[Windows.DataObject]::new()
    $drop.SetData([Windows.DataFormats]::FileDrop,[string[]]@($b,$a,$c,$a))
    $desk.ImportDrop($drop)
    Assert-Result ($desk.Book.Chapters.Count -eq 3) 'FileDrop removes duplicates'
    $codes=$desk.Book.Issues.Code
    Assert-Result ($codes -contains 'image' -and $codes -contains 'anchor' -and $codes -contains 'chapter' -and $codes -contains 'math' -and $codes -contains 'html' -and !(Find-Control Export).IsEnabled) 'One scan catches five defects'
    Render-Desk issues
    Render-Desk compactIssues 720 500 2
    Invoke-Control Toggle
    Render-Desk smallchecks 720 500 2
    Invoke-Control Refresh
    Assert-Result ((Find-Control Proof).Visibility -eq 'Visible') 'Compact checks return to proof'
    Render-Desk fullAgain
    Set-Text $c "# Lights at sea
![Leak](../north/海.png)
![Web](https://example.invalid/z.png)
[Bad](javascript:alert)
![Escape](%2e%2e/north/海.png)
![UNC](//host/z.png)"
    Invoke-Control Refresh
    Assert-Result ($desk.Book.Errors -eq 5) 'Reject traversal, encoded escape, network and script'
    $out=Join-Path $root 'Tides.epub'
    Set-Text $out 'sentinel'
    Assert-Result (!$desk.Save($out) -and [IO.File]::ReadAllText($out) -eq 'sentinel') 'Blocked export preserves existing file'
    Set-Text $c '# Lights at sea
<script>demo</script>
$$x^2$$'
    Invoke-Control Refresh
    Assert-Result ($desk.Book.Errors -eq 0 -and $desk.Book.Issues.Count -eq 2) 'Raw HTML and math review before export'
    Assert-Result ($desk.Save((Join-Path $root 'literal.epub'))) 'Warned content exports as text'
    $zip=[IO.Compression.ZipFile]::OpenRead((Join-Path $root 'literal.epub'))
    try {
        $literal=Read-Part 'EPUB/c3.xhtml'
        Assert-Result ($literal.Contains('&lt;script&gt;demo&lt;/script&gt;') -and !$literal.Contains('<script>') -and $literal.Contains('$$x^2$$')) 'HTML inert and formula preserved'
    } finally { $zip.Dispose() }
    Set-Text $c ("# Lights at sea
" + ("A quiet night. " * 450))
    Invoke-Control Refresh
    (Find-Control Title).Text='The Soundings'
    (Find-Control Author).Text='A. Marlow'
    (Find-Control Chapters).SelectedIndex=1
    Invoke-Control Up
    Assert-Result ($desk.Book.Chapters[0].Source -eq $a -and $desk.Book.Images.Count -eq 2 -and $desk.Book.Errors -eq 0) 'Move, rescan and map same-name pictures'
    Render-Desk ready
    $tree=(Find-Control Chapters).Items[0].Children[1].Children
    Assert-Result ($tree.Count -ge 3 -and $tree[2] -is [Windows.Controls.Button]) 'Navigable heading tree'
    $tree[2].RaiseEvent([Windows.RoutedEventArgs]::new([Windows.Controls.Button]::ClickEvent))
    Assert-Result ((Find-Control Chapters).SelectedIndex -eq 0) 'Section selects chapter'
    Assert-Result (!(Find-Control BookLanguage).IsChecked) 'Predominantly English book has English metadata'
    (Find-Control BookLanguage).IsChecked=$true
    Assert-Result (!$desk.Save((Join-Path $root 'mistake.md')) -and !(Test-Path "$root\mistake.md")) 'Wrong output extension fails safely'
    Assert-Result ($desk.Save((Join-Path $root '中文.epub'))) 'Chinese metadata output'
    $zip=[IO.Compression.ZipFile]::OpenRead((Join-Path $root '中文.epub'))
    try { Assert-Result ((Read-Part 'EPUB/book.opf') -match '<dc:language>zh-CN</dc:language>') 'Manual language override' } finally { $zip.Dispose() }
    Assert-Result (!(Find-Control BookEnglish).IsChecked) 'Book language choices are exclusive'
    (Find-Control BookEnglish).IsChecked=$true
    Assert-Result (!(Find-Control BookLanguage).IsChecked) 'Book language reverts independently'
    Invoke-Control Chinese
    Assert-Result ($desk.Zh -and [Ferry.Desk]::new($prefs).Zh -and (Find-Control Title).Text -eq 'The Soundings' -and (Find-Control Chapters).SelectedIndex -eq 0) 'Chinese, persistence and working state'
    Invoke-Control Cover
    Render-Desk zh
    Invoke-Control Cover
    Invoke-Control English
    Render-Desk small 720 500 2
    (Find-Control Chapters).SelectedIndex=2
    Invoke-Control Next
    Assert-Result ((Find-Control Body).Children.Count -gt 0) 'Long paragraph retains visible text'
    $page=(Find-Control Page).Text
    Invoke-Control Chinese
    Assert-Result ((Find-Control Previous).IsEnabled -and $page -eq (Find-Control Page).Text) 'Pagination survives language change'
    Invoke-Control Previous
    Invoke-Control Remove
    Assert-Result ($desk.Book.Chapters.Count -eq 2) 'Remove'
    $desk.Import([string[]]@($c))
    Invoke-Control Up
    Invoke-Control Down
    (Find-Control Chapters).SelectedIndex=0
    Render-Desk smallzh 720 500 2
    Assert-Result ($desk.Save($out)) 'Small layout exports after reorder'
    $lock=[IO.File]::Open($out,[IO.FileMode]::Open,[IO.FileAccess]::Read,[IO.FileShare]::None)
    try { Assert-Result (!$desk.Save($out)) 'Locked target failure' } finally { $lock.Dispose() }
    Assert-Result (@(Get-ChildItem $root -Filter '*.tmp').Count -eq 0 -and $desk.Save($out)) 'Retry without abandoned temporary files'
    Invoke-Control English
    Assert-Result (![Ferry.Desk]::new($prefs).Zh) 'Return to English'
    Render-Desk action
    Set-Text $prefs 'invalid'
    Assert-Result (![Ferry.Desk]::new($prefs).Zh) 'Invalid preference falls back to English'
    $desk=[Ferry.Desk]::new("$prefs\denied")
    Invoke-Control Chinese
    Assert-Result $desk.Zh 'Unavailable settings allow in-session change'
    $bytes=[IO.File]::ReadAllBytes($out)
    Assert-Result ([BitConverter]::ToUInt16($bytes,8) -eq 0 -and [BitConverter]::ToUInt16($bytes,28) -eq 0 -and [Text.Encoding]::ASCII.GetString($bytes,30,28) -ceq 'mimetypeapplication/epub+zip') 'OCF first stored entry'
    $zip=[IO.Compression.ZipFile]::OpenRead($out)
    try {
        foreach($e in $zip.Entries) {
            if ($e.Name -match '\.(opf|xml|xhtml)$') {
                $xml=Read-Part $e.FullName
                [void]([xml]$xml)
                if ($xml -match '(?i)<script|javascript:|file:|[A-Z]:\\|(?:src|href)="https?:') {throw 'Active or private content'}
            }
        }
        $opf=[xml](Read-Part 'EPUB/book.opf')
        $nav=Read-Part 'EPUB/nav.xhtml'
        $first=Read-Part 'EPUB/c1.xhtml'
        $second=Read-Part 'EPUB/c2.xhtml'
        Assert-Result ((Read-Part 'META-INF/container.xml') -match 'EPUB/book.opf' -and $opf.package.metadata.title -eq 'The Soundings' -and ($opf.package.spine.itemref.idref -join ',') -eq 'cover,c1,c2,c3' -and $zip.GetEntry('EPUB/cover.png').Length -gt 1000) 'Package, cover and spine'
        Assert-Result ($nav -match 'c1.xhtml.*c2.xhtml.*c3.xhtml' -and $first -match 'href="c2.xhtml#灯塔-1"' -and $second -match 'id="灯塔-1"' -and $second -match 'href="c1.xhtml#the-crossing"') 'Navigation and bidirectional anchors'
        Assert-Result ($first -match 'src="i1.png"' -and $second -match 'src="i2.png"' -and $zip.GetEntry('EPUB/i1.png').Length -ne $zip.GetEntry('EPUB/i2.png').Length) 'Two distinct embedded plates'
    } finally { $zip.Dispose() }
    Assert-Result ((Find-Control English).Content -eq 'English') 'English remains available'
    Assert-Result ($nav.Contains('c1.xhtml#the-crossing') -and $nav.Contains('c2.xhtml#灯塔-1')) 'Nested navigation headings'
    Assert-Result ([IO.File]::ReadAllText($a) -eq $one) 'Original untouched'
    Set-Text $c '# 中文书名
## 小节 {#custom}
[本页](#custom)
![x](bad.jpg)'
    Set-Text "$root\bad.jpg" 'not an image'
    $probe=[Ferry.Book]::Inspect([string[]]@($c))
    Assert-Result ($probe.Errors -eq 1 -and $probe.Links -eq 1) 'Reject fake image, resolve explicit anchor'
    [IO.File]::WriteAllBytes($c,[byte[]](255,255,255))
    Assert-Result ([Ferry.Book]::Inspect([string[]]@($c)).Errors -eq 1) 'Reject malformed UTF-8'
    if ($Evidence) { [IO.File]::Copy($out,(Join-Path $Evidence 'Tides.epub'),$true) }
} finally {
    if ([IO.Path]::GetDirectoryName($root) -eq [IO.Path]::GetTempPath().TrimEnd('\') -and [IO.Path]::GetFileName($root) -match '^Ferry-[a-f0-9]{32}$') {
        Remove-Item -LiteralPath $root -Recurse -Force
    }
}
