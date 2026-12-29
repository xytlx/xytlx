using System;
using System.IO;
using System.Linq;
using System.Text;
using System.Threading;
using System.Collections.Generic;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Threading;
using System.Windows.Media;
using System.Windows.Media.Imaging;
using System.Windows.Controls.Primitives;
using System.Web.Script.Serialization;
using System.Diagnostics;

class WindowTests {
    static Studio app;
    static string folder,model;
    static T Get<T>(string id) where T:FrameworkElement {return (T)app.View.FindName(id);}
    static void Click(string name) {
        var b=Get<Button>(name);
        Checks.Assert(b.IsEnabled,name+" enabled");
        b.RaiseEvent(new RoutedEventArgs(ButtonBase.ClickEvent)); Pump(40);
    }
    static void Pump(int ms) {
        var loop=new DispatcherFrame();
        var timer=new DispatcherTimer {Interval=TimeSpan.FromMilliseconds(ms)};
        timer.Tick+=(s,e)=>{timer.Stop();loop.Continue=false;};
        timer.Start();Dispatcher.PushFrame(loop);
    }
    static void Ready() {
        var clock=Stopwatch.StartNew();
        while(app.Busy && clock.Elapsed.TotalSeconds<240)Pump(50);
        Checks.Assert(!app.Busy,"settled "+Get<TextBlock>("Status").Text);
    }
    static void Capture(string name) {
        Pump(240);
        var v=(FrameworkElement)app.View.Content;
        var b=new RenderTargetBitmap((int)v.ActualWidth,(int)v.ActualHeight,96,96,PixelFormats.Pbgra32);
        b.Render(v);
        var png=new PngBitmapEncoder();png.Frames.Add(BitmapFrame.Create(b));
        using(var f=File.Create(Path.Combine(folder,name+".png")))png.Save(f);
    }
    static string FileAt(string name){return Path.Combine(folder,name);}
    static string Speech(string line,bool cn,int i) {
        var path=FileAt((cn?"zh":"en")+i+".wav");
        if(!File.Exists(path))Checks.Speak(path,line,cn,i==1);
        return path;
    }
    static void Load(string path) {
        app.Load(path); Ready();
        Checks.Assert(app.PathName==path,"audio loaded");
    }
    static void Score(bool cn) {
        var samples=cn?Checks.Chinese:Checks.English;
        var json=new JavaScriptSerializer();
        Get<ComboBox>("Speech").SelectedIndex=cn?2:1;
        for(int i=0;i<samples.Length;i++) {
            Load(Speech(samples[i],cn,i));Click("Transcribe"); Ready();
            Checks.Assert(app.WriteFile(FileAt("check.lxc"),"lxc"),"save before next clip"); var line=string.Join(" ",app.Lines.Select(c=>c.Text));
            var item=new {language=cn?"zh":"en",reference=samples[i],actual=line,stereo=i==1};
            Console.WriteLine(json.Serialize(item));
            File.AppendAllText(FileAt("pairs.jsonl"),json.Serialize(item)+"\n",new UTF8Encoding(false));
        }
    }
    static void OpenWindow(string prefs) {
        app=new Studio(prefs);
        app.View.ShowActivated=false;
        app.View.Show();
        Pump(180);
    }
    [STAThread] static int Main(string[] args) {
        try {
            folder=Directory.CreateDirectory(args[0]).FullName;model=args[1];
            var cfg=Directory.CreateDirectory(FileAt(Guid.NewGuid().ToString("N"))).FullName;
            var application=new Application{ShutdownMode=ShutdownMode.OnExplicitShutdown};
            SynchronizationContext.SetSynchronizationContext(new DispatcherSynchronizationContext()); OpenWindow(cfg);
            Checks.Assert(!app.Chinese,"English on first launch");
            Capture("empty");
            app.SetModel(model);Ready();
            if(args.Length>2 && args[2]=="score") {
                File.WriteAllText(FileAt("pairs.jsonl"),"",new UTF8Encoding(false));
                Score(false);Score(true);
            }
            Run(cfg,args.Length>2?args[2]:"smoke");
            Console.WriteLine("WINDOW PASS");
            return 0;
        } catch(Exception e) { Console.Error.WriteLine(e.GetType().Name+" "+e.Message+" "+e.StackTrace);return 1; }
    }
    sealed class Feed:IInput {
        byte[] data;
        public bool Closed;
        public Feed(byte[] content){data=content;}
        public void Read(Stream s,bool last){if(last)s.Write(data,0,data.Length);}
        public void Dispose(){Closed=true;}
    }
    static byte[] Combined(bool cn) {
        using(var s=new MemoryStream()){
            var list=cn?Checks.Chinese:Checks.English;
            for(int i=0;i<list.Length;i++) {
                var pcm=Audio.Decode(Speech(list[i],cn,i),CancellationToken.None);
                s.Write(pcm.Bytes,0,pcm.Bytes.Length);
                s.Write(new byte[25760],0,25760);
            }
            return s.ToArray();
        }
    }
    static void VerifyLines(string tag) {
        Checks.Assert(app.Lines.Count>=2,tag+" recognized "+app.Lines.Count);
        Doc.Validate(app.Lines,Audio.Decode(app.PathName,CancellationToken.None).Duration);
        Console.WriteLine(Doc.Export(app.Lines,"srt"));
    }
    static void Run(string cfg,string mode) {
        if(mode=="score")return;
        if(mode=="precision") {
            var track=FileAt("long.wav"); Load(track);
            var wave=Get<Grid>("Timeline");
            app.SeekPoint(Math.Round(wave.ActualWidth*.5));
            int initial=app.Playhead;
            if(app.View.FindName("Zoom")!=null)Click("Zoom");
            app.SeekPoint(Math.Round(wave.ActualWidth*.5)+14);
            Console.WriteLine("14 pixels advanced "+(app.Playhead-initial)+" ms");
            Checks.Assert(Math.Abs(app.Playhead-initial-100)<=12,"seek within 12 ms of 100 ms step");
            app.View.Close();return;
        }
        if(mode=="edge"){
            var target=FileAt(Guid.NewGuid().ToString("N")+".wav");
            var source=new Feed(new byte[32000]);
            app.BeginRecording(target,()=>source);
            File.WriteAllText(target,"do not replace");
            Click("Record");
            Console.WriteLine("Save race: "+Get<TextBlock>("Status").Text);
            Checks.Assert(source.Closed && File.ReadAllText(target)=="do not replace","conflict protected");
            Checks.Assert(!Get<Button>("Open").IsEnabled && Get<Button>("Record").Content.ToString()=="Save recording","unsaved recording can be retried");
            var saved=FileAt(Guid.NewGuid().ToString("N")+".wav");
            app.SaveRecording(saved);Ready();
            Checks.Assert(Audio.Decode(saved,CancellationToken.None).Duration==1000 && Get<Button>("Open").IsEnabled,"retry retains PCM");
            app.View.Close();
            return;
        }
        bool fresh=mode=="full";
        var en=FileAt("Morning notes.wav");var zh=FileAt("中文听写练习.wav");
        var src=Combined(false);
        if(!File.Exists(en))Audio.From(src).Save(en);
        if(!File.Exists(zh))Audio.From(Combined(true)).Save(zh);
        var hash=Audio.Decode(en,CancellationToken.None).Hash;
        Load(en); Get<ComboBox>("Speech").SelectedIndex=1;
        var draft=FileAt("original.lxc");
        if(fresh || !File.Exists(draft)) {
            Click("Transcribe");Capture("busy");Ready();VerifyLines("en");
            Checks.Assert(app.WriteFile(draft,"lxc"),"write draft");
        } else app.Restore(draft);
        var rows=Get<ListBox>("Rows");
        var words=Get<TextBox>("Words");
        var query=Get<TextBox>("Search");
        var timeline=Get<Grid>("Timeline");
        var orig=app.Lines;var duration=src.Length/32;
        app.SeekPoint(timeline.ActualWidth*(orig[1].Start+125.0)/duration);
        Checks.Assert(app.Selected==1 && Math.Abs(app.Playhead-orig[1].Start-125)<3,"wave position and selection");
        Capture("en");
        var row=(ListBoxItem)rows.ItemContainerGenerator.ContainerFromIndex(0);
        var press=new System.Windows.Input.MouseButtonEventArgs(System.Windows.Input.Mouse.PrimaryDevice,0,System.Windows.Input.MouseButton.Left);
        press.RoutedEvent=UIElement.PreviewMouseLeftButtonDownEvent;press.Source=row;
        rows.RaiseEvent(press); Pump(220);
        Checks.Assert(app.Selected==0 && app.Playhead>orig[0].Start && app.Playhead<=orig[0].End,"row press selects phrase");
        Console.WriteLine("Playhead at "+app.Playhead+" ms, status "+Get<TextBlock>("Status").Text);
        Click("Next"); Click("Prev");
        words.Text="The morning train leaves from platform seven.";
        Get<TextBox>("To").Text="08:00:00.000"; Click("Apply");
        Checks.Assert(app.Lines==orig && words.Text.Contains("train"),"invalid edit retained");
        Capture("error");
        Get<TextBox>("To").Text=Doc.Clock(orig[0].End-30);
        Click("Locale");
        Checks.Assert(app.Chinese && words.Text.Contains("train") && app.Selected==0,"live language with edit");
        Click("Locale");Click("Apply");
        Checks.Assert(app.Lines[0].End==orig[0].End-30 && app.Lines[0].Text.Contains("seven"),"apply timing and text");
        Click("Undo");Checks.Assert(app.Lines==orig,"undo edit");Click("Redo");
        words.CaretIndex=17; Click("Split");
        Checks.Assert(app.Lines.Count==orig.Count+1,"split in window");
        Click("Prev");Click("Merge");Checks.Assert(app.Lines.Count==orig.Count,"join");
        query.Text="train";Pump(50);Checks.Assert(app.Selected==0 && Get<TextBlock>("Match").Text.StartsWith("1"),"find");
        Click("Zoom");Click("Replay");Capture("action");Click("Zoom");
        Click("Next");query.Clear();
        var edited=app.Lines;
        foreach(var kind in new[]{"txt","srt","vtt","lxc"}) {
            var f=FileAt("校对稿."+kind);
            Checks.Assert(app.WriteFile(f,kind),"export "+kind);
            if(kind=="txt")Checks.Assert(File.ReadAllText(f)==Doc.Export(edited,"txt"),"plain text");
            else {app.Restore(f);Checks.Assert(Doc.Export(app.Lines,"srt")==Doc.Export(edited,"srt"),kind+" read back");}
        }
        Checks.Assert(!app.WriteFile(en,"txt") && Audio.Decode(en,CancellationToken.None).Hash==hash,"original protected");
        Click("Locale"); app.View.Close();Pump(90); OpenWindow(cfg);Ready();
        Checks.Assert(app.Chinese,"saved language");
        Load(en);app.Restore(FileAt("校对稿.lxc"));
        Checks.Assert(Doc.Export(app.Lines,"srt")==Doc.Export(edited,"srt"),"restart and reopen");
        var bad=FileAt("bad.wav");File.WriteAllText(bad,"damaged");app.Load(bad);Ready();
        Checks.Assert(app.PathName==en && app.Lines.Count>0,"damaged preserves work");
        var silence=FileAt("quiet.wav");if(!File.Exists(silence))Audio.From(new byte[160000]).Save(silence);
        Load(silence); Click("Transcribe");Ready();Checks.Assert(app.Lines.Count==0,"no silence hallucination");
        var zhDraft=FileAt("zh.lxc");Get<ComboBox>("Speech").SelectedIndex=2;
        if(fresh || !File.Exists(zhDraft)){
            var stream=new Feed(Audio.Decode(zh,CancellationToken.None).Bytes);
            var target=FileAt("听写录音"+DateTime.Now.ToString("HHmmss")+".wav");
            app.BeginRecording(target,()=>stream);Pump(170);Click("Record");Ready();
            Checks.Assert(stream.Closed && File.Exists(target) && app.PathName==target,"controlled recording stop");
            VerifyLines("zh");Checks.Assert(app.WriteFile(zhDraft,"lxc"),"save Chinese draft");
        }
        Load(zh);app.Restore(zhDraft);Checks.Assert(app.Lines.Count>=2,"relink identical audio");
        Click("Next"); words=Get<TextBox>("Words"); words.Text=Checks.Chinese[1];
        if(Get<Button>("Apply").IsEnabled)Click("Apply");
        Checks.Assert(app.Lines[1].Text==Checks.Chinese[1],"correct Chinese text after restart"); Capture("zh");Checks.Assert(app.WriteFile(FileAt("proof.lxc"),"lxc"),"corrected draft");
        app.View.Width=968;app.View.Height=674;Pump(180);Capture("compact");
        app.View.Width=1184;app.View.Height=808;
        var longPath=FileAt("long.wav");
        if(!File.Exists(longPath)){
            var data=new byte[32000*720];
            for(int i=0;i+src.Length<data.Length;i+=src.Length)Buffer.BlockCopy(src,0,data,i,src.Length);
            Audio.From(data).Save(longPath);
        }
        Load(longPath);Click("Transcribe");
        var clock=Stopwatch.StartNew();
        while(app.Busy && Directory.GetFiles(folder,"input.wav",SearchOption.AllDirectories).Length==0 && clock.Elapsed.TotalSeconds<60)Pump(100);
        Pump(550);
        Checks.Assert(app.Busy && Process.GetProcessesByName("whisper-cli").Any(p=>p.MainModule.FileName.StartsWith(folder,StringComparison.OrdinalIgnoreCase)),"long CPU process started");
        Click("Cancel");Ready();
        Checks.Assert(app.PathName==longPath && Directory.GetDirectories(folder,"LXV-*").Length==0,"cancel and scratch removal");
        Load(en);app.Restore(draft);Checks.Assert(app.Lines.Count==orig.Count,"recover after cancel");
        app.View.Close();File.WriteAllText(Path.Combine(cfg,"language.txt"),"xx");
        OpenWindow(cfg);Ready();Checks.Assert(!app.Chinese,"invalid preference fallback");app.View.Close();
        OpenWindow(bad);Click("Locale");Checks.Assert(app.Chinese && Get<TextBlock>("Status").Text.Length>0,"read-only session change");app.View.Close();
    }
}
