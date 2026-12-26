param([string]$Exe = (Join-Path $PSScriptRoot '..\LXTurnPip.exe'), [string]$Screens)
$ErrorActionPreference = 'Stop'
function Assert-Result($ok, $why) { if (!$ok) { throw "FAIL $why" }; $script:checks++ }
$checks = 0
Assert-Result (Test-Path -LiteralPath $Exe -PathType Leaf) 'missing built LXTurnPip.exe'
$Exe = (Resolve-Path -LiteralPath $Exe).Path
$env:LXTURNPIP_HOME = Join-Path ([IO.Path]::GetTempPath()) ('LXTurnPip-lab-' + [Guid]::NewGuid().ToString('N'))
$lab = $env:LXTURNPIP_HOME
$env:LXTURNPIP_AUDIO = 'memory'
function Start-Cue([string]$options, [string]$json) {
    $i = New-Object Diagnostics.ProcessStartInfo
    $i.FileName = $Exe
    $i.UseShellExecute = $false
    $i.CreateNoWindow = $true
    $i.RedirectStandardOutput = $true
    $i.StandardOutputEncoding = [Text.Encoding]::UTF8
    $i.Arguments = $options
    if ($json) { $i.Arguments += ' "' + ($json -replace '(\\*)"','$1$1\"') + '"' }
    [Diagnostics.Process]::Start($i)
}
function Read-Cue($job, $code=0) {
    Assert-Result ($job.WaitForExit(8000)) 'one-shot exit'
    $message = $job.StandardOutput.ReadToEnd()
    Assert-Result ($job.ExitCode -eq $code) "exit expected $code got $($job.ExitCode) $message"
    $job.Dispose()
    $message
}
function Test-Cue($options, $json, $expect, $code=0) {
    $result = Read-Cue (Start-Cue $options $json) $code
    Assert-Result ($result -cmatch $expect -and $result -notmatch 'SECRET') "expected $expect got $result"
}
$one = '{"type":"agent-turn-complete","thread-id":"SECRET-A","turn-id":"SECRET-B","input-messages":["SECRET-unused"],"last-assistant-message":"SECRET"}'
Test-Cue '--help' '' 'Usage'
Test-Cue '--lang zh-CN --help' '' '用法'
Test-Cue '--lang zz --help' '' 'Usage' 2
Test-Cue '--notify' '{"type":"other","nest":{"type":"agent-turn-complete"}}' 'ignored'
Test-Cue '--notify' '{"type":"AGENT-TURN-COMPLETE"}' 'ignored'
foreach ($bad in @('{}','null','[]','{"type":true}','{"type":""}','{"type":"x",}','{"type":"x"}junk','{"type":"x","type":"agent-turn-complete"}','{"type":"agent-turn-complete","turn-id":[]}','{"type":"x","nested":00}','{"type":"x","x":"\q"}',('['*37 + '0' + ']'*37))) {
    Test-Cue '--notify' $bad 'invalid' 2
}
Test-Cue '--notify' '' 'Usage' 2
Test-Cue '--dry-run --notify' $one 'would-play'
Test-Cue '--dry-run --notify' $one 'duplicate'
$jobs = 1..6 | ForEach-Object { Start-Cue '--notify' $one }
$replies = $jobs | ForEach-Object { Read-Cue $_ }
Assert-Result (@($replies -match 'memory').Count -eq 1 -and @($replies -match 'duplicate').Count -eq 5) "concurrent dedup $replies"
Test-Cue '--notify' ($one.Replace('SECRET-unused','SECRET-alternate')) 'duplicate'
Test-Cue '' ($one.Replace('SECRET-A','SECRET-C')) 'memory'
Test-Cue '--notify' '{"type":"agent-turn-complete","thread-id":"sample-X"}' 'memory'
Test-Cue '--notify' '{"thread-id":"sample-X","type":"agent-turn-complete","other":"sample"}' 'duplicate'
Test-Cue '--notify' '{"thread-id":"sample-Y","type":"agent-turn-complete"}' 'memory'
Test-Cue '--notify' ($one.Replace('SECRET-B','SECRET-D')) 'memory'
Test-Cue '--notify' '{"ty\u0070e":"agent-turn-complete","extra":[true,false,null,-2.0e-4,{"note":"\u8bd5"}]}' 'memory'
Test-Cue '--notify' '{"type":"agent-turn-complete"}' 'duplicate'
$env:LXTURNPIP_AUDIO = 'unavailable'
Test-Cue '--notify' ($one.Replace('SECRET-B','SECRET-F')) 'no-device' 3
$env:LXTURNPIP_AUDIO = 'memory'
Assert-Result (!(Get-ChildItem $lab -File | Select-String -SimpleMatch SECRET)) 'no event text or IDs persisted'
Write-Output 'CLI / JSON / concurrent suppression / device fallback passed'
Add-Type -AssemblyName PresentationFramework,PresentationCore,WindowsBase,System.Xaml
[void][Reflection.Assembly]::LoadFrom($Exe)
$p = New-Object LX.Options
$p.Quiet = $true
foreach ($m in @(0,419,1320,1439)) { Assert-Result ($p.Block($m) -eq 'quiet') "overnight $m" }
foreach ($m in @(420,1319)) { Assert-Result ($p.Block($m) -eq 'ready') "outside $m" }
$p.Start=480; $p.End=720
Assert-Result ($p.Block(480) -eq 'quiet' -and $p.Block(720) -eq 'ready') 'day edges'
$p.Mute=$true
Assert-Result ($p.Block(500) -eq 'muted') 'mute precedence'
foreach ($level in @(0,20,80)) {
    $bytes=[LX.Sound]::Wave($level)
    Assert-Result ($bytes.Length -eq (44 + 48000*0.24*2) -and [Text.Encoding]::ASCII.GetString($bytes,0,4) -eq 'RIFF') 'PCM duration and header'
    $peak=0
    for($j=44;$j -lt $bytes.Length;$j+=2){$peak=[Math]::Max($peak,[Math]::Abs([int][BitConverter]::ToInt16($bytes,$j)))}
    if ($level -eq 0) { Assert-Result ($peak -eq 0) 'zero means silence' }
    if ($level -eq 20) { $low=$peak; Assert-Result ($peak -gt 200) 'non-empty signal' }
    if ($level -eq 80) { Assert-Result ([Math]::Abs($peak-4*$low) -le 4) 'volume scaling' }
}
function Open-Panel {
    $script:panel = New-Object LX.Panel
    $script:w = $panel.Window
    $w.ShowActivated=$false; $w.ShowInTaskbar=$false
    $w.WindowStartupLocation='Manual'; $w.Left=-24000; $w.Top=-24000
    $w.Show()
    $w.UpdateLayout()
}
function Get-Part($name){$w.FindName($name)}
function Press-Part($name){
    $part=Get-Part $name
    Assert-Result ($part.IsEnabled -and $part.IsVisible) "$name available"
    $peer=[Windows.Automation.Peers.UIElementAutomationPeer]::CreatePeerForElement($part)
    $peer.GetPattern([Windows.Automation.Peers.PatternInterface]::Invoke).Invoke()
    $w.Dispatcher.Invoke([Action]{}, [Windows.Threading.DispatcherPriority]::ApplicationIdle)
    if ($name -eq 'Preview') {
        $watch=[Diagnostics.Stopwatch]::StartNew()
        while (!(Get-Part Preview).IsEnabled -and $watch.ElapsedMilliseconds -lt 2500) {
            Start-Sleep -Milliseconds 10
            $w.Dispatcher.Invoke([Action]{},[Windows.Threading.DispatcherPriority]::ApplicationIdle)
        }
    }
    $w.UpdateLayout()
}
function Test-Controls {
    foreach ($id in 'En','Zh','Setup','Mute','Volume','Quiet','StartAt','EndAt','Interval','Preview','Complete','Repeat','Unknown','Simulate','Save','Revert') {
        $element=Get-Part $id
        $peer=[Windows.Automation.Peers.UIElementAutomationPeer]::CreatePeerForElement($element)
        Assert-Result ($element.Focusable -and $peer.GetName().Length -gt 0) "keyboard and UIA label $id"
    }
    $focus=Get-Part StartAt
    [void]$focus.Focus()
    $forward=New-Object Windows.Input.TraversalRequest ([Windows.Input.FocusNavigationDirection]::Next)
    Assert-Result ($focus.MoveFocus($forward) -and (Get-Part EndAt).IsKeyboardFocused) 'keyboard advances to end time'
}
function Render-Panel($name, $scale=1.25) {
    $v=$w.Content; $w.UpdateLayout()
    $bmp=New-Object Windows.Media.Imaging.RenderTargetBitmap ([int]($v.ActualWidth*$scale)),([int]($v.ActualHeight*$scale)),(96*$scale),(96*$scale),([Windows.Media.PixelFormats]::Pbgra32)
    $bmp.Render($v)
    Assert-Result ($bmp.PixelWidth -gt 700 -and $bmp.PixelHeight -gt 400) "render $name"
    if ($name -and $Screens) {
        $enc=New-Object Windows.Media.Imaging.PngBitmapEncoder
        $enc.Frames.Add([Windows.Media.Imaging.BitmapFrame]::Create($bmp))
        $s=[IO.File]::Create((Join-Path $Screens "$name.png"))
        try { $enc.Save($s) } finally { $s.Dispose() }
    }
}
[Threading.Thread]::CurrentThread.CurrentUICulture = [Globalization.CultureInfo]::GetCultureInfo('zh-CN')
Open-Panel
Assert-Result ((Get-Part Preview).Content -eq 'Play cue' -and !(Test-Path "$lab\language")) 'first launch English'
Test-Controls
[void](Get-Part Preview).Focus()
Render-Panel en
$ms60=Get-Part Tick60
Assert-Result ($null -ne $ms60) 'time scale anchored to PCM plot'
$origin=$ms60.TranslatePoint((New-Object Windows.Point ($ms60.ActualWidth/2),0),(Get-Part Wave))
Assert-Result ([math]::Abs($origin.X - (Get-Part Wave).ActualWidth*.25) -lt 2) '60 ms at 25 percent'
(Get-Part Interval).Text='301'
Press-Part Save
Assert-Result ((Get-Part Feedback).Text -match '300') 'invalid repeat window'
Press-Part Revert
Assert-Result ((Get-Part Interval).Text -eq '15') 'revert default settings'
Press-Part Preview
Assert-Result ((Get-Part Feedback).Text -match 'memory') 'preview in memory'
(Get-Part Volume).Value=57
(Get-Part Quiet).IsChecked=$true
(Get-Part StartAt).Text='24:05'
Press-Part Save
Assert-Result ((Get-Part Feedback).Text -match 'HH:mm') 'invalid time'
(Get-Part StartAt).Text='07:00'
Press-Part Save
Assert-Result ((Get-Part Feedback).Text -match 'different') 'equal time'
(Get-Part StartAt).Text='21:30'
(Get-Part Quiet).IsChecked=$false
[void](Get-Part Repeat).Focus()
Press-Part Repeat
Press-Part Simulate
Assert-Result ((Get-Part Outcome).Text -match 'Repeat') 'simulation'
[void](Get-Part Simulate).Focus()
Render-Panel action
(Get-Part Quiet).IsChecked=$true
Press-Part Zh
Assert-Result ((Get-Part Preview).Content -eq '试听提示音' -and (Get-Part Volume).Value -eq 57 -and (Get-Part StartAt).Text -eq '21:30') 'preserve changes'
Press-Part Save
Test-Controls
Press-Part Unknown
Press-Part Simulate
[void](Get-Part Simulate).Focus()
Assert-Result ((Get-Part Detail).Text -match 'agent-turn-complete') 'explain supported type'
Render-Panel zh
Test-Cue '--help' '' '用法'
Test-Cue '--lang en --help' '' 'Usage'
Test-Cue '--help' '' '用法'
Press-Part Setup
Assert-Result ((Get-Part Snippet).Text -match '--notify' -and (Get-Part Guide).IsVisible) 'manual setup'
Press-Part En
Assert-Result ((Get-Part Guide).IsVisible -and (Get-Part Snippet).Text -eq 'notify = ["C:/Tools/LXTurnPip.exe", "--notify"]') 'keep code on language switch'
Press-Part Zh
Press-Part Back
$w.Close()
Open-Panel
Assert-Result ((Get-Part Preview).Content -match '试听' -and (Get-Part StartAt).Text -eq '21:30') 'reopen'
Press-Part En
$minute=[LX.Options]::Now
(Get-Part StartAt).Text=[LX.Options]::Clock(($minute+1435)%1440)
(Get-Part EndAt).Text=[LX.Options]::Clock(($minute+5)%1440)
Press-Part Save
Test-Cue '--notify' $one 'quiet'
Press-Part Preview
Assert-Result ((Get-Part Feedback).Text -match 'Quiet') 'quiet schedule stops preview'
(Get-Part Quiet).IsChecked=$false
(Get-Part Mute).IsChecked=$true
Press-Part Save
Test-Cue '--notify' $one 'muted'
Press-Part Preview
Assert-Result ((Get-Part Feedback).Text -match 'Muted') 'mute stops preview'
(Get-Part Mute).IsChecked=$false
(Get-Part Volume).Value=0
Press-Part Save
Test-Cue '--notify' $one 'zero'
Press-Part Preview
Assert-Result ((Get-Part Feedback).Text -match 'zero') 'zero-volume preview'
(Get-Part Interval).Text='0'
(Get-Part Volume).Value=44
Press-Part Save
Test-Cue '--notify' $one 'memory'
Test-Cue '--notify' $one 'memory'
Press-Part Repeat
Press-Part Simulate
Assert-Result ((Get-Part Outcome).Text -match 'Would play') 'disabled interval in simulation'
(Get-Part Interval).Text='15'
Press-Part Save
Press-Part Unknown
Press-Part Simulate
Assert-Result ((Get-Part Outcome).Text -match 'Ignored') 'unknown preview'
Press-Part Complete
Press-Part Simulate
Assert-Result ((Get-Part Outcome).Text -match 'Would play') 'eligible preview'
$env:LXTURNPIP_AUDIO='unavailable'
Press-Part Preview
Assert-Result ((Get-Part Feedback).Text -match 'audio') 'GUI device failure'
$env:LXTURNPIP_AUDIO='memory'
$w.Width=800; $w.Height=530; $w.UpdateLayout()
Render-Panel '' 1
Render-Panel '' 2
Assert-Result ((Get-Part Scroll).ScrollableWidth -gt 0) 'compact horizontal access'
Assert-Result ((Get-Part Scroll).ScrollableHeight -gt 0) 'scroll in compact viewport'
$w.Close()
[IO.File]::WriteAllText("$lab\language",'xx')
Open-Panel
Assert-Result ((Get-Part Preview).Content -eq 'Play cue') 'invalid language fallback'
$w.Close()
[IO.File]::WriteAllText("$lab\settings",'broken')
Test-Cue '--notify' $one 'storage' 4
Open-Panel
Press-Part Save
$w.Close()
Test-Cue '--notify' ($one.Replace('SECRET-A','SECRET-recovered')) 'memory'
[IO.File]::WriteAllText("$lab\recent",'corrupt')
Test-Cue '--notify' $one 'storage' 4
[IO.File]::WriteAllText("$lab\recent",'')
Test-Cue '--notify' $one 'memory'
$stale=[IO.File]::ReadAllText("$lab\recent").Split(' ')[0]+' '+[DateTime]::UtcNow.AddMinutes(-6).Ticks
[IO.File]::WriteAllText("$lab\recent",$stale)
Test-Cue '--notify' $one 'memory'
$env:LXTURNPIP_HOME="$lab\settings"
Open-Panel
Press-Part Zh
Press-Part Save
Assert-Result ((Get-Part Preview).Content -match '试听' -and (Get-Part Feedback).Text -match '无法') 'storage failure session switch'
$w.Close()
Test-Cue '--notify' $one 'storage' 4
$env:LXTURNPIP_HOME=Join-Path $lab 'startup'
$script:started=$false
$timer=New-Object Windows.Threading.DispatcherTimer
$timer.Interval=[TimeSpan]::FromMilliseconds(100)
$timer.add_Tick({
    $timer.Stop()
    $main=[Windows.Application]::Current.MainWindow
    $script:started=($main.FindName('Preview').Content -eq 'Play cue')
    $main.Close()
})
$timer.Start()
$app=New-Object Windows.Application
$boot=New-Object LX.Panel
$boot.Window.ShowActivated=$false; $boot.Window.ShowInTaskbar=$false
$boot.Window.WindowStartupLocation='Manual'
$boot.Window.Left=-24000; $boot.Window.Top=-24000
$exit=$app.Run($boot.Window)
Assert-Result ($script:started -and $exit -eq 0) 'isolated WPF application startup and close'
Write-Output "PASS $checks assertions. Isolated synthetic input and memory audio only."
