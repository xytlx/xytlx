param([string]$Out = "$PSScriptRoot\build", [switch]$Test, [switch]$WindowTest, [string]$Pictures, [string]$App)
$ErrorActionPreference='Stop'
$Out=[IO.Path]::GetFullPath($Out)
[IO.Directory]::CreateDirectory($Out) | Out-Null
$fw="$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319"
$refs=@('System.Xaml','WindowsBase','PresentationCore','PresentationFramework')|ForEach-Object {
    if($_ -eq 'System.Xaml'){"/r:$fw\$_.dll"}else{"/r:$fw\WPF\$_.dll"}
}
function Invoke-BuildCS {
    & "$fw\csc.exe" /nologo /codepage:65001 /optimize+ /platform:x64 @refs @args
    if ($LASTEXITCODE) {throw 'Compilation failed'}
}
$saved=@{}
Push-Location $PSScriptRoot
try {
    if(!$App){
        Invoke-BuildCS "/out:$Out\MakeIcon.exe" tools\MakeIcon.cs
        & "$Out\MakeIcon.exe" src\icon.svg "$Out\app.ico"
        if($LASTEXITCODE){throw 'Icon generation failed'}
        $App="$Out\LXStashPoppy.exe"
        Invoke-BuildCS /target:winexe "/out:$App" "/win32icon:$Out\app.ico" "/resource:$Out\app.ico,icon" "/resource:src\Desk.xaml,ui" "/resource:src\messages.json,strings" /r:System.Windows.Forms.dll /r:System.Web.Extensions.dll src\*.cs
    }
    if($Test -or $WindowTest){
        if($env:GIT_DIR -or $env:GIT_WORK_TREE -or $env:GIT_INDEX_FILE -or $env:GIT_OBJECT_DIRECTORY -or $env:GIT_COMMON_DIR){
            throw 'Run tests outside a Git-managed process with no repository overrides.'
        }
        foreach($key in 'LX_TEST_GIT','GIT_CONFIG_COUNT','GIT_CONFIG_PARAMETERS','GIT_CONFIG_NOSYSTEM','GIT_CONFIG_GLOBAL','GIT_ALLOW_PROTOCOL','GIT_TERMINAL_PROMPT'){
            $saved[$key]=[Environment]::GetEnvironmentVariable($key)
        }
        $env:GIT_CONFIG_COUNT=$null
        $env:GIT_CONFIG_PARAMETERS=$null
        $env:LX_TEST_GIT=(Get-Command git.exe -CommandType Application|Select-Object -First 1).Source
        $env:GIT_CONFIG_NOSYSTEM='1'
        $env:GIT_CONFIG_GLOBAL='NUL'
        $env:GIT_ALLOW_PROTOCOL=''
        $env:GIT_TERMINAL_PROMPT='0'
    }
    if($Test){
        Invoke-BuildCS "/out:$Out\Test.exe" tests\Test.cs src\Git.cs src\Repo.cs
        & "$Out\Test.exe"
        if($LASTEXITCODE){throw 'Repository tests failed'}
    }
    if($WindowTest){
        if(!$Pictures){$Pictures="$Out\pictures"}
        Invoke-BuildCS "/out:$Out\WindowTest.exe" tests\Window.cs
        & "$Out\WindowTest.exe" $App $Pictures
        if($LASTEXITCODE){throw 'Window tests failed'}
    }
} finally {
    foreach($key in $saved.Keys){[Environment]::SetEnvironmentVariable($key,$saved[$key],'Process')}
    Pop-Location
}
