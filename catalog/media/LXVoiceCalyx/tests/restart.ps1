param([Parameter(Mandatory)][string]$App,[Parameter(Mandatory)][string]$Work,[Parameter(Mandatory)][string]$Model)
$ErrorActionPreference='Stop'
$A='LXVoiceCalyx'
$unz=Join-Path $Work ([Guid]::NewGuid().ToString("N"))
[void][IO.Directory]::CreateDirectory($unz)
Copy-Item "$App\*" -Recurse -Destination $unz
[IO.File]::WriteAllText("$unz\language.txt","zh-CN")
[IO.File]::WriteAllText("$unz\model.path",(Resolve-Path $Model).Path)
[IO.File]::SetLastWriteTimeUtc("$unz\model.path",[DateTime]::UtcNow.AddDays(-1))
$old=[IO.File]::GetLastWriteTimeUtc("$unz\model.path")
if(!("OwnedWindow" -as [type])){
Add-Type -TypeDefinition @"
using System;
using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Text;
public static class OwnedWindow {
    delegate bool Callback(IntPtr h,IntPtr arg);
    [DllImport("user32.dll")] static extern bool EnumThreadWindows(int thread,Callback f,IntPtr a);
    [DllImport("user32.dll",CharSet=CharSet.Unicode)] static extern int GetWindowText(IntPtr win,StringBuilder s,int n);
    [DllImport("user32.dll")] static extern bool PostMessage(IntPtr win,uint msg,IntPtr w,IntPtr l);
    public static IntPtr Find(Process p) {
        IntPtr result=IntPtr.Zero;
        foreach(ProcessThread thread in p.Threads) {
            EnumThreadWindows(thread.Id,(h,a)=>{
                var title=new StringBuilder(512);
                GetWindowText(h,title,512);
                if(title.ToString()=="LXVoiceCalyx")result=h;
                return true;
            },IntPtr.Zero);
        }
        return result;
    }
    public static bool Close(IntPtr h) {return PostMessage(h,0x10,IntPtr.Zero,IntPtr.Zero);}
}
"@
}
$p1=Start-Process -FilePath "$unz\$A.exe" -WorkingDirectory $unz -PassThru -WindowStyle Hidden
try {
 $clock=[Diagnostics.Stopwatch]::StartNew()
 do { Start-Sleep -Milliseconds 300;$p1.Refresh();$hw=[OwnedWindow]::Find($p1) }while(!$p1.HasExited -and $hw -eq 0 -and $clock.Elapsed.TotalSeconds -lt 40)
 if(!$hw){throw 'not found'}
 $p1.WaitForInputIdle(6000)
 while(!$p1.HasExited -and [IO.File]::GetLastWriteTimeUtc("$unz\model.path") -eq $old -and $clock.Elapsed.TotalSeconds -lt 20) {Start-Sleep -Milliseconds 200}
 if($p1.HasExited){throw "Startup failed with exit $($p1.ExitCode)"}
 if([IO.File]::GetLastWriteTimeUtc("$unz\model.path") -eq $old){throw 'Verified model was not restored on startup'}
 $report=[ordered]@{title=$A;hwnd=$hw.ToInt64();path=$p1.Path;responding=$p1.Responding;sha256=(Get-FileHash $p1.Path).Hash}
 if(![OwnedWindow]::Close($hw) -or !$p1.WaitForExit(15000)){throw "no close"}
 $report.exit=$p1.ExitCode
 $report|ConvertTo-Json
 if($p1.ExitCode){throw "bad exit"}
 "PASS direct launch, own native window title, WM_CLOSE and clean exit"
} finally {if(!$p1.HasExited){$p1.Kill()}}
