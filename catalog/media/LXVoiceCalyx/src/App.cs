using System;
using System.IO;
using System.Linq;
using System.Collections.Generic;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Input;
using System.Windows.Automation;
using System.Windows.Threading;
using System.Windows.Markup;
using System.Windows.Media;
using System.Reflection;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.Win32;

[assembly:AssemblyTitle("LXVoiceCalyx")]
[assembly:AssemblyVersion("0.1.0.0")]
[assembly:AssemblyCompany("xytlx")]

public partial class Studio {
    [STAThread] static void Main() {
        var application=new Application();
        var studio=new Studio(Root);
        application.Run(studio.View);
    }
    static string Root {get{return Path.GetDirectoryName(typeof(Studio).Assembly.Location);}}
    public Window View;
    public string PathName {get;private set;}
    public bool Chinese {get;private set;}
    public bool Busy {get{return job!=null;}}
    public List<Cue> Lines {get;private set;}
    string settings,model="",tier="",stateEn="",stateZh="";
    string phase="";
    int progress;
    CancellationTokenSource job;
    readonly DispatcherTimer timer=new DispatcherTimer();
    Audio audio;
    bool dirty,binding;
    int index=-1;
    IInput input;
    MemoryStream recording;
    string recordedPath;
    Audio unsaved;
    readonly Player player=new Player();
    T Get<T>(string name) where T:FrameworkElement {return (T)View.FindName(name);}
    Button B(string id){return Get<Button>(id);}
    TextBlock Label(string id){return Get<TextBlock>(id);}
    TextBox Box(string id){return Get<TextBox>(id);}
    ListBox Rows {get{return Get<ListBox>("Rows");}}
    string L(string en,string zh){return Chinese?zh:en;}
    void On(string name,Action run){B(name).Click+=(s,e)=>run();}
    static Visibility Show(bool yes){return yes?Visibility.Visible:Visibility.Collapsed;}
    string Setting(string key){return Path.Combine(settings,key);}
    void Say(string en,string zh) {
        stateEn=en;stateZh=zh; Label("Status").Text=L(en,zh);
    }
    void Name(FrameworkElement control,string en,string zh) {
        control.ToolTip=L(en,zh);
        AutomationProperties.SetName(control,L(en,zh));
    }
    public Studio(string config) {
        settings=config;
        Chinese=Prefs.Language(Prefs.Read(Setting("language.txt")))=="zh-CN";
        using(var stream=typeof(Studio).Assembly.GetManifestResourceStream("Window.xaml"))
            View=(Window)XamlReader.Load(stream);
        if(SystemParameters.WorkArea.Height<View.Height)View.Height=Math.Max(View.MinHeight,SystemParameters.WorkArea.Height);
        if(SystemParameters.WorkArea.Width<View.Width)View.Width=Math.Max(View.MinWidth,SystemParameters.WorkArea.Width);
        Lines=new List<Cue>();
        On("Locale",()=>{
            Chinese=!Chinese;Translate();
            if(!Prefs.Save(Setting("language.txt"),L("en","zh-CN")))Storage();
        });
        On("Help",Help);
        On("Open",PickAudio);
        On("Model",PickModel);
        On("Record",Record);
        On("Start",()=>{if(audio==null)PickAudio();else if(model=="")PickModel();else Transcribe();});
        On("Transcribe",Transcribe);
        On("DraftIn",DraftIn);
        On("Cancel",()=>{
            if(job!=null){job.Cancel();Refresh();}
            else if(unsaved!=null && DiscardRecording()) {
                unsaved=null;Say("Recording discarded.","已放弃录音。");Refresh();
            }
        });
        On("Save",()=>SaveAs("lxc"));
        On("Export",()=>SaveAs("export"));
        On("Copy",Copy);
        BindEditor();
        BindTransport();
        timer.Interval=TimeSpan.FromMilliseconds(45);
        timer.Tick+=(s,e)=>Tick();
        View.Loaded+=(s,e)=>{timer.Start();Draw();};
        View.Closing+=(s,e)=>{
            if(input!=null || Busy) {
                e.Cancel=true;
                Say("Stop recording or cancel the current task before closing.","请先停止录音或取消当前任务，再关闭窗口。");
            } else if((unsaved!=null && !DiscardRecording()) || !CanReplace())e.Cancel=true;
        };
        View.Closed+=(s,e)=>{timer.Stop();player.Dispose();};
        View.PreviewKeyDown+=Key;
        View.Drop+=(s,e)=>{
            if(!Busy && input==null && unsaved==null && e.Data.GetDataPresent(DataFormats.FileDrop)) {
                var paths=(string[])e.Data.GetData(DataFormats.FileDrop);
                if(paths.Length==1)Load(paths[0]);else Say("Open one recording at a time.","请一次打开一份录音。");
            }
        };
        Translate();Position(0);
        // A cold start can construct this window before Application.Run installs
        // WPF's synchronization context. Restore models only on the running dispatcher.
        View.Dispatcher.BeginInvoke(DispatcherPriority.Loaded,new Action(RestoreModel));
    }
    void RestoreModel() {
        if(!View.IsLoaded || Busy || model!="")return;
        string stored=Prefs.Read(Setting("model.path"));
        if(stored!="" && Audio.Local(stored) && File.Exists(stored))SetModel(stored);
        else foreach(var file in new[]{"ggml-small-q5_1.bin","ggml-base.bin"}) {
            var local=Path.Combine(Root,file);
            if(File.Exists(local)){SetModel(local);break;}
        }
    }
    void TagText(DependencyObject node) {
        var el=node as FrameworkElement;
        if(el!=null && el.Tag is string) {
            var parts=el.Tag.ToString().Split('|');
            if(parts.Length==2) {
                if(el is ContentControl)((ContentControl)el).Content=L(parts[0],parts[1]);
                if(el is TextBlock)((TextBlock)el).Text=L(parts[0],parts[1]);
            }
        }
        if(node is ListBox || node is TextBox)return;
        foreach(var child in LogicalTreeHelper.GetChildren(node).OfType<DependencyObject>().ToArray())TagText(child);
    }
    void Translate() {
        View.Language=XmlLanguage.GetLanguage(L("en","zh-CN"));
        TagText(View);
        B("Locale").Content=L("English  /  简体中文","简体中文  /  English");
        Name(B("Locale"),"Switch to Simplified Chinese","切换到英语");
        Name(B("Help"),"Help and model setup","帮助与模型设置");
        Name(B("Open"),"Open local recording · Ctrl+O","打开本地录音 · Ctrl+O");
        Name(B("Prev"),"Previous phrase · Alt+Up","上一句 · Alt+↑");
        Name(B("Next"),"Next phrase · Alt+Down","下一句 · Alt+↓");
        Name(B("Split"),"Place the text cursor between words. Uses the playhead inside this phrase, otherwise proportional time.","把光标放在两段文字之间。播放头在句内时按播放头分割，否则按文字比例分配时长。");
        Name(B("Replay"),"Play selected phrase · F4","播放选中句 · F4");
        Name(B("FindNext"),"Next match · Enter","下一个匹配 · Enter");
        Name(B("FindPrev"),"Previous match · Shift+Enter","上一个匹配 · Shift+Enter");
        Name(Box("Search"),"Find text · Ctrl+F","搜索文字 · Ctrl+F");
        Name(Box("Words"),"Phrase text · Ctrl+Enter to apply","句子文字 · Ctrl+Enter 应用");
        Name(Box("From"),"Start time · hh:mm:ss.fff","开始时码 · 时:分:秒.毫秒");
        Name(Box("To"),"End time · hh:mm:ss.fff","结束时码 · 时:分:秒.毫秒");
        Name(Get<ComboBox>("Speech"),"Spoken language","录音语言");
        Name(Get<Grid>("Timeline"),"Seek · Left or Right for one second","定位 · 左右方向键移动一秒");
        AutomationProperties.SetName(Rows,L("Transcript. Select a phrase to listen.","转写稿。选择句子回听。"));
        Say(stateEn,stateZh); Refresh(); Draw();
    }
    void Storage(){Say("Preferences cannot be saved here. Changes apply to this session.","当前目录无法保存偏好，本次会话内仍然有效。");}
    void Help() {
        MessageBox.Show(View,L(
            "Select the original ggml-small-q5_1.bin or ggml-base.bin from ggerganov/whisper.cpp. The README has direct links and hashes. Or place a model next to the app and reopen it.\n\nOpen or drop WAV, MP3, M4A or FLAC (up to 2 hours). Choose the spoken language for short clips. Record saves a new WAV when stopped. Obtain consent first.\n\nZoom in at the playhead for fine seeking. Click a phrase to replay. F4 repeats it. Ctrl+Space plays or pauses. Ctrl+F finds text. Set a text cursor before splitting. A playhead inside the phrase sets the split time. Ctrl+Enter applies edits. Ctrl+Z undoes. Ctrl+S saves a draft. Reopen the same audio before loading the draft.\n\nReview text and timing before sharing. Drafts and temporary files are plain data. Model path and language preferences are stored beside the app.",
            "请选择 ggerganov/whisper.cpp 的原版 ggml-small-q5_1.bin 或 ggml-base.bin。下载链接和校验值见 README.zh-CN.md。也可将模型放在程序旁并重启。\n\n打开或拖入 WAV、MP3、M4A 或 FLAC，最长两小时。短录音建议指定录音语言。请先获得录音同意，停止后保存为新 WAV。\n\n在播放头附近局部放大可精细定位。点击句子回听，F4 重播，Ctrl+空格 播放或暂停，Ctrl+F 搜索。拆分前放好文字光标，播放头位于句内时会用它确定分割时间。Ctrl+Enter 应用，Ctrl+Z 撤销，Ctrl+S 保存草稿。重开草稿前请打开同一录音。\n\n分享前请核对文字与时间。草稿和临时文件未加密。模型路径和语言偏好保存在程序旁。"),L("Help","帮助"));
    }
    void Refresh() {
        bool ready=!Busy && input==null && unsaved==null;
        bool active=index>=0 && index<Lines.Count;
        B("Open").IsEnabled=B("Model").IsEnabled=ready;
        B("Record").IsEnabled=!Busy;
        B("Record").Content=unsaved!=null?L("Save recording","保存录音"):input==null?L("Record","录音"):L("Stop & transcribe","停止并转写");
        B("Model").Content=tier==""?L("Select model","选择模型"):L("Model  ·  ","模型  ·  ")+tier;
        Name(B("Model"),"Select a verified .bin model · See ? for setup","选择经校验的 .bin 模型 · 详情见帮助");
        Label("FileTitle").Text=input!=null || unsaved!=null?Path.GetFileName(recordedPath):audio==null?L("No recording","尚未打开录音"):Path.GetFileName(PathName);
        Label("FileTitle").ToolTip=Label("FileTitle").Text;
        Get<ComboBox>("Speech").IsEnabled=ready;
        B("Transcribe").IsEnabled=ready && audio!=null;
        B("Transcribe").Content=Lines.Count==0?L("Transcribe","开始转写"):L("Transcribe again","重新转写");
        B("Cancel").Visibility=Show(Busy || unsaved!=null);
        B("Cancel").Content=unsaved!=null?L("Discard","放弃录音"):L("Cancel","取消");
        B("Cancel").IsEnabled=unsaved!=null || (Busy && !job.IsCancellationRequested);
        B("Zoom").Visibility=Show(ready && audio!=null && audio.Duration>2000);
        B("Zoom").Content=zoom?L("Full track","完整波形"):L("Zoom in","局部放大");
        B("Replay").Visibility=Show(ready);
        B("Replay").IsEnabled=ready && active;
        var bar=Get<ProgressBar>("Progress");
        bar.Visibility=Show(Busy);
        bar.IsIndeterminate=Busy && progress<=0;
        bar.Value=Math.Max(progress,0);
        Phase();
        B("Play").IsEnabled=ready && audio!=null;
        B("Prev").IsEnabled=ready && index>0;
        B("Next").IsEnabled=ready && index+1<Lines.Count;
        B("DraftIn").IsEnabled=ready;
        foreach(string id in new[]{"Save","Copy","Export","Split"})B(id).IsEnabled=ready && active;
        B("Merge").IsEnabled=ready && active && index+1<Lines.Count;
        B("Undo").IsEnabled=ready && undo.Count>0;
        B("Redo").IsEnabled=ready && redo.Count>0;
        B("Reset").IsEnabled=B("Apply").IsEnabled=ready && Pending();
        Rows.IsEnabled=ready;
        Box("Search").IsEnabled=ready && active;
        B("FindNext").IsEnabled=B("FindPrev").IsEnabled=ready && active;
        foreach(string s in new[]{"Words","From","To"})Box(s).IsEnabled=ready && active;
        Label("Count").Text=Lines.Count.ToString();
        Label("Editing").Text=active?L("Phrase ","第 ")+(index+1)+L(""," 句"):L("Edit phrase","校对句子");
        Get<StackPanel>("Empty").Visibility=Show(!active && ready);
        bool needModel=model=="";
        Label("Prompt").Text=audio==null?L("Open a recording to begin","打开录音开始转写"):
            needModel?L("Choose a local speech model","选择本地语音模型"):L("Ready to transcribe","录音已就绪");
        Label("Guide").Text=audio==null?L("Drop a WAV, MP3, M4A or FLAC file here.","拖入 WAV、MP3、M4A 或 FLAC 文件。"):
            needModel?L("Use ggml-small-q5_1.bin or ggml-base.bin. See ? for setup.","选择 ggml-small-q5_1.bin 或 ggml-base.bin。获取方法见帮助。"):
            L("For short clips, choose the spoken language first.","短录音建议先指定录音语言。");
        B("Start").Content=audio==null?L("Open audio","打开音频"):needModel?L("Select model","选择模型"):L("Transcribe","开始转写");
        Name(B("Play"),player.Playing?"Pause · Ctrl+Space":"Play · Ctrl+Space",player.Playing?"暂停 · Ctrl+空格":"播放 · Ctrl+空格");
    }
    void Phase() {
        string label="";
        if(Busy)label=job.IsCancellationRequested?L("Cancelling…","正在取消…"):
            phase=="audio"?L("Reading audio…","正在读取音频…"):phase=="model"?L("Checking SHA-256…","正在校验 SHA-256…"):
            L("Transcribing","正在转写")+(progress==0?"…":"  "+progress+"%");
        else if(input!=null)label=L("Recording  ","正在录音  ")+Doc.Clock((int)recording.Length/32);
        Label("Phase").Text=label;
    }
    bool CanReplace() {
        return !(dirty || Pending()) || MessageBox.Show(View,L("Discard unsaved changes to this transcript?","放弃当前转写稿中未保存的修改？"),"LXVoiceCalyx",MessageBoxButton.YesNo,MessageBoxImage.Warning,MessageBoxResult.No)==MessageBoxResult.Yes;
    }
    async void Work<T>(string task,Func<CancellationToken,T> run,Action<T> done) {
        if(Busy || input!=null || unsaved!=null)return;
        Pause();phase=task;progress=0;
        var current=job=new CancellationTokenSource();
        Say("",""); Refresh();
        try {
            T output=await Task.Run(()=>run(current.Token));
            current.Token.ThrowIfCancellationRequested();
            job=null; done(output);
        } catch(OperationCanceledException) {
            Say("Cancelled. Your previous work is intact.","已取消，保留原有内容。");
        } catch(Exception e) {
            if(task=="model")Say("Model check failed. Select the original Base or Small Q5 .bin file.","模型校验失败，请选择原版 Base 或 Small Q5 的 .bin 文件。");
            else if(task=="audio")Say("Cannot decode. Use a local WAV, MP3, M4A or FLAC (0.1 s – 2 h) with Windows media support.","无法解码。请使用本地 WAV、MP3、M4A 或 FLAC（0.1 秒至 2 小时），并确认系统支持媒体播放。");
            else if(e.Message=="silent")Say("No speech found. Check the recording or choose its language.","未检测到语音，请检查录音或指定录音语言。");
            else if(e is InvalidDataException)Say("Check the model and recording, then retry.","请检查模型和录音后重试。");
            else Say("Transcription failed. Check the model, engine folder, free space and Visual C++ x64 runtime.","转写失败。请检查模型、engine 目录、磁盘空间和 Visual C++ x64 运行库。");
        } finally {if(job==current)job=null;current.Dispose();Refresh();}
    }
    void PickAudio() {
        var d=new OpenFileDialog{Filter=L("Audio","音频")+"|*.wav;*.mp3;*.m4a;*.flac",Title=L("Open audio","打开音频")};
        if(d.ShowDialog(View)==true)Load(d.FileName);
    }
    public void Load(string path) {
        if(!CanReplace())return;
        Work("audio",t=>Audio.Decode(path,t),a=>{
            Attach(a,path);
            if(a.Silent)Say("This recording is silent. Open another file.","此录音为静音，请打开其他文件。");
        });
    }
    void Attach(Audio a,string path) {
        zoom=false;offset=0;scale=Math.Max(1,a.Peaks.Max());
        audio=a; PathName=path; dirty=false;
        undo.Clear();redo.Clear();Box("Search").Clear();
        Bind(new List<Cue>(),-1);Position(0);Draw();
    }
    void PickModel() {
        var d=new OpenFileDialog{Filter=L("Whisper model","Whisper 模型")+"|*.bin",Title=L("Select Base or Small Q5","选择 Base 或 Small Q5")};
        if(d.ShowDialog(View)==true)SetModel(d.FileName);
    }
    public void SetModel(string path) {
        Work("model",t=>Engine.CheckModel(path),result=>{
            tier=result;model=path;
            Say("Model verified · SHA-256","模型已验证 · SHA-256");
            if(!Prefs.Save(Setting("model.path"),path))Storage();
        });
    }
    void Transcribe() {
        if(audio==null || Busy || input!=null)return;
        if(model==""){PickModel();return;}
        if(!Commit())return;
        if(Lines.Count>0 && MessageBox.Show(View,L("Replace the transcript after recognition? You can undo this.","识别成功后替换转写稿？此操作可撤销。"),"LXVoiceCalyx",MessageBoxButton.YesNo,MessageBoxImage.Question,MessageBoxResult.No)!=MessageBoxResult.Yes)return;
        string lang=new[]{"auto","en","zh"}[Get<ComboBox>("Speech").SelectedIndex];
        Work("run",token=>Engine.Run(Path.Combine(Root,"engine"),model,audio,lang,p=>{
            View.Dispatcher.BeginInvoke(new Action(()=>{
                if(job!=null && job.Token==token) {progress=Math.Max(progress,p); Get<ProgressBar>("Progress").IsIndeterminate=false;
                    Get<ProgressBar>("Progress").Value=progress; Phase();}
            }));
        },token),lines=>{
            Change(lines,0);
            Say("Transcribed locally. Check the text and timing.","本地转写完成，请核对文字和时码。");
        });
    }
    void Record() {
        if(input!=null){StopRecording();return;}
        if(unsaved!=null){
            var save=new SaveFileDialog{Filter="WAV|*.wav",Title=L("Save to a new WAV file","保存到新 WAV 文件")};
            if(save.ShowDialog(View)==true)SaveRecording(save.FileName);
            return;
        }
        if(model==""){Say("Choose a model before recording.","录音前请先选择模型。");PickModel();return;}
        if(!CanReplace())return;
        var dialog=new SaveFileDialog {Filter="WAV|*.wav",FileName="Recording-"+DateTime.Now.ToString("yyyyMMdd-HHmmss"),
            Title=L("Choose a new file. Record only with permission.","选择新文件，请仅在获得同意后录音。")};
        if(dialog.ShowDialog(View)==true)BeginRecording(dialog.FileName,()=>new Microphone());
    }
    public void BeginRecording(string path,Func<IInput> open) {
        if(Busy || input!=null || unsaved!=null)return;
        Pause();
        try {
            if(!Audio.Local(path) || File.Exists(path) || !path.EndsWith(".wav",StringComparison.OrdinalIgnoreCase))throw new InvalidDataException();
            using(new FileStream(path,FileMode.CreateNew,FileAccess.Write,FileShare.None,1,FileOptions.DeleteOnClose)){}
            recordedPath=path;recording=new MemoryStream();input=open();
            Say("Stop to save a new WAV and transcribe.","停止后保存为新 WAV 并转写。");
        } catch(InvalidDataException){Say("Choose a new local WAV filename. Existing files are protected.","请使用新的本地 WAV 文件名，已有文件受保护。");}
        catch {Say("Cannot start. Check microphone permission, input device and folder access.","无法录音，请检查麦克风权限、输入设备和目录写入权限。");}
        Refresh();
    }
    void StopRecording() {
        try {
            input.Read(recording,true);
        } catch {
            // Keep complete buffers already received if the device disconnects.
        } finally {
            input.Dispose();input=null;
        }
        try {unsaved=Audio.From(recording.ToArray());}
        catch {Say("No usable recording. Check the microphone and record for at least 0.1 seconds.","没有可用录音，请检查麦克风并录制至少 0.1 秒。");}
        finally {recording.Dispose();recording=null;Refresh();}
        if(unsaved!=null)SaveRecording(recordedPath);
    }
    bool DiscardRecording() {
        return MessageBox.Show(View,L("Discard this unsaved recording permanently?","永久放弃这段未保存的录音？"),
            "LXVoiceCalyx",MessageBoxButton.YesNo,MessageBoxImage.Warning,MessageBoxResult.No)==MessageBoxResult.Yes;
    }
    public void SaveRecording(string file) {
        if(unsaved==null)return;
        try {
            if(!Audio.Local(file) || !file.EndsWith(".wav",StringComparison.OrdinalIgnoreCase))throw new IOException();
            unsaved.Save(file);
        } catch {
            Say("Recording held in memory. Choose Save recording and use a new WAV filename.","录音仍在内存中。请点“保存录音”，改用新 WAV 文件名。");
            Refresh();return;
        }
        var a=unsaved;unsaved=null; Attach(a,file);Refresh();
        Transcribe();
    }
}
