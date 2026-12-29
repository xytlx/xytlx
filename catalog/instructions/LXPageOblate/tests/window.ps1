# Run the compiled WPF window off screen with synthetic inputs and isolated preferences.
function Wait-Desk {
    $clock=[Diagnostics.Stopwatch]::StartNew()
    do {
        $frame=[Windows.Threading.DispatcherFrame]::new()
        [void]$w.Dispatcher.BeginInvoke([Windows.Threading.DispatcherPriority]::ApplicationIdle,[Action]{$frame.Continue=$false})
        [Windows.Threading.Dispatcher]::PushFrame($frame)
        if($clock.Elapsed.TotalSeconds -gt 100){throw 'UI did not settle'}
        if($desk.Busy){Start-Sleep -Milliseconds 20}
    } while($desk.Busy)
    $w.UpdateLayout()
}
function Press-Button($name){
    $b=$w.FindName($name)
    Assert-True ($b.IsEnabled -and $b.IsVisible) "Cannot press $name"
    $b.RaiseEvent([Windows.RoutedEventArgs]::new([Windows.Controls.Button]::ClickEvent,$b))
    Wait-Desk
}
function Save-Screen($name){
    if(!$Screens){return}
    [void][IO.Directory]::CreateDirectory($Screens)
    Wait-Desk
    $v=$w.Content
    $img=[Windows.Media.Imaging.RenderTargetBitmap]::new([int]$v.ActualWidth,[int]$v.ActualHeight,96,96,[Windows.Media.PixelFormats]::Pbgra32)
    $img.Render($v)
    $enc=[Windows.Media.Imaging.PngBitmapEncoder]::new()
    $enc.Frames.Add([Windows.Media.Imaging.BitmapFrame]::Create($img))
    $fs=[IO.File]::Create((Join-Path $Screens "$name.png"))
    try {$enc.Save($fs)} finally {$fs.Dispose()}
}
function Show-Desk($pref) {
    $script:desk=[PagePack.Desk]::new($pref)
    $script:w=$desk.View
    $w.WindowStartupLocation='Manual'
    $w.Left=-26000; $w.Top=-26000
    $w.Width=1424;$w.Height=932
    $w.ShowInTaskbar=$false;$w.ShowActivated=$false
    $w.Show()
    Wait-Desk
}
$pref=Join-Path $dir 'prefs'
Show-Desk $pref
try {
    Assert-True (!$desk.Chinese -and !(Test-Path $pref) -and $desk.Pages -eq 12) 'English first use and sample'
    Assert-True ($w.FindName('Save').IsEnabled -and $w.FindName('Open').Focusable) 'Missing starter controls'
    Save-Screen 'en'
    $peer=[Windows.Automation.Peers.ButtonAutomationPeer]::new($w.FindName('Tile1'))
    Assert-True ($peer.GetName().Contains('Page 01')) 'Thumbnail accessible name'
    Press-Button Clear
    Assert-True (!$w.FindName('Save').IsEnabled) 'Empty state'
    Press-Button Odd
    Assert-True ($desk.Selected -eq 6) 'Odd pages'
    Press-Button Next
    Assert-True ($desk.Start -eq 7) 'Switch sheets'
    Press-Button Previous
    Press-Button Rail4
    Assert-True ($desk.Selected -eq 7) 'Select by number'
    Press-Button Tile4
    Assert-True ($desk.Selected -eq 6) 'Toggle a thumbnail'
    Press-Button Zoom3
    Assert-True $w.FindName('Detail').IsVisible 'Detail view'
    $key=[Windows.Input.KeyEventArgs]::new([Windows.Input.Keyboard]::PrimaryDevice,[Windows.PresentationSource]::FromVisual($w),0,[Windows.Input.Key]::Escape)
    $key.RoutedEvent=[Windows.Input.Keyboard]::PreviewKeyDownEvent
    $w.RaiseEvent($key)
    Wait-Desk
    Assert-True (!$w.FindName('Detail').IsVisible) 'Escape did not dismiss preview'
    $w.FindName('Range').Text='1,1-2'
    Assert-True (!$w.FindName('Save').IsEnabled) 'Duplicate range accepted'
    $w.FindName('Range').Text='6, 2-3, 5'
    $w.FindName('Question').Text='How do pages 2 and 5 compare with the values in the table on page 3?'
    Press-Button Fine
    Press-Button Zoom3
    $fit=$w.FindName('Full').ActualWidth
    Assert-True ($fit -gt 340) "Inspector rendered too small ($fit)"
    Press-Button ZoomIn
    Assert-True ($w.FindName('Full').ActualWidth -gt $fit) 'Zoom in'
    Press-Button ZoomOut
    $hint=$w.FindName('Estimate').Text
    Assert-True ($hint -match 'MiB') 'No size hint'
    $desk.Export((Join-Path $dir 'Atlas.zip'))
    Wait-Desk
    Assert-True ((Test-Path -LiteralPath "$dir/Atlas.zip") -and $desk.State -eq 'done') 'Window export'
    Assert-True ($hint -ne $w.FindName('Estimate').Text) 'Actual ZIP size should replace the estimate'
    Save-Screen 'action'
    Press-Button Back
    Press-Button Zh
    Assert-True ($desk.Chinese -and $w.FindName('Question').Text.StartsWith('How') -and $w.FindName('Range').Text -eq '6, 2-3, 5') 'State lost on switch'
    Press-Button Normal
    $w.FindName('Question').Text='对照第 3 页的表格与第 5 页的曲线，哪些数值值得进一步核对？请注明页码。'
    $w.FindName('Range').Text='2-5'
    Save-Screen 'zh'
    $desk.Export((Join-Path $dir 'zh.zip'))
    Wait-Desk
    $zip=[IO.Compression.ZipFile]::OpenRead((Join-Path $dir 'zh.zip'))
    try {
        $rd=[IO.StreamReader]::new($zip.GetEntry('index.md').Open())
        $text=$rd.ReadToEnd(); $rd.Dispose()
        Assert-True ($text.Contains('第 5 页') -and $text.Contains('页面索引') -and $text.Contains('值得进一步核对')) 'Chinese export'
    } finally {$zip.Dispose()}
    foreach($scale in 1.25,2.0) {
        $w.Content.LayoutTransform=[Windows.Media.ScaleTransform]::new($scale,$scale)
        $w.Width=980*$scale; $w.Height=650*$scale
        Wait-Desk
        Assert-True ($w.FindName('Range').ActualWidth -gt 180 -and $w.FindName('Tile1').ActualWidth -gt 110) "Scaled controls $scale range $($w.FindName('Range').ActualWidth) tile $($w.FindName('Tile1').ActualWidth) screen $($w.ActualWidth) content $($w.Content.ActualWidth)"
        $w.FindName('Save').BringIntoView()
        Wait-Desk
    }
    $w.Content.LayoutTransform=[Windows.Media.Transform]::Identity
    $bad=Join-Path $dir 'broken.pdf'; [IO.File]::WriteAllText($bad,'broken')
    $desk.LoadFile($bad);Wait-Desk
    Assert-True ($desk.State -eq 'invalid' -and $desk.Pages -eq 12) 'Bad file recovery'
    $desk.LoadFile($source);Wait-Desk
    Assert-True ($desk.Pages -eq 12 -and $desk.State -eq 'ready') 'PDF reopen'
    $desk.Export((Join-Path $dir 'aborted.zip'))
    Assert-True $desk.Busy 'No busy state'
    Press-Button Cancel
    Assert-True ($desk.State -eq 'cancel' -and !(Test-Path "$dir/aborted.zip")) 'Cancel UI'
} finally { $w.Close() }
Show-Desk $pref
try {
    Assert-True $desk.Chinese 'Language not remembered'
    Press-Button En
    Assert-True (!$desk.Chinese) 'English restore'
} finally {$w.Close()}
[IO.File]::WriteAllText("$pref/language",'invalid')
$desk=[PagePack.Desk]::new($pref)
Assert-True (!$desk.Chinese) 'Invalid language fallback'
$desk.View.Close()
Show-Desk $bad
try {
    Press-Button Zh
    Assert-True ($desk.Chinese -and $desk.Pages -eq 12) 'Storage failure'
} finally {$w.Close()}
Write-Output 'PASS WPF startup, sheet navigation, thumbnail and track, zoom, invalid input, export in both languages, scaling, error recovery, cancellation, language fallback and persistence'
