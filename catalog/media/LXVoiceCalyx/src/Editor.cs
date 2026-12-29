using System;
using System.IO;
using System.Linq;
using System.Windows;
using System.Windows.Input;
using System.Windows.Controls;
using System.Collections.Generic;
using Microsoft.Win32;

public partial class Studio {
    sealed class Snapshot {public List<Cue> Lines; public int Index;}
    readonly List<Snapshot> undo=new List<Snapshot>(),redo=new List<Snapshot>();
    static void Push(List<Snapshot> history,List<Cue> lines,int pos) {
        history.Add(new Snapshot{Lines=lines,Index=pos});
        if(history.Count>100)history.RemoveAt(0);
    }
    void BindEditor() {
        On("Apply",()=>Commit());
        On("Undo",()=>History(undo,redo));On("Redo",()=>History(redo,undo));
        On("Reset",()=>{Fields();Say("","");Refresh();});
        On("Split",()=>{
            int caret=Box("Words").CaretIndex;
            if(!Commit())return;
            try {Change(Doc.Split(Lines,index,caret,position),index+1);}
            catch {Say("Place the cursor between two parts of the phrase, then split.","请将光标放在两段文字之间，再拆分。");Box("Words").Focus();}
        });
        On("Merge",()=>{
            if(Commit())try{Change(Doc.Merge(Lines,index),index);}
            catch {Say("Merged text is too long. Shorten it first.","合并后的文字过长，请先缩短。");}
        });
        foreach(var id in new[]{"From","To","Words"})Box(id).TextChanged+=(s,e)=>{
            if(binding)return;
            Pause();
            B("Reset").IsEnabled=B("Apply").IsEnabled=Pending();
        };
        Rows.PreviewMouseLeftButtonDown+=(s,e)=>{
            var row=ItemsControl.ContainerFromElement(Rows,e.OriginalSource as DependencyObject) as ListBoxItem;
            if(row!=null) {
                e.Handled=true;int target=Rows.ItemContainerGenerator.IndexFromContainer(row);
                if(Commit()){Select(target,true);Rows.Focus();Replay();}
            }
        };
        Rows.SelectionChanged+=(s,e)=>{
            if(binding || Rows.SelectedIndex<0)return;
            int next=Rows.SelectedIndex;
            if(Commit()){Pause();Select(next,true);}
            else {binding=true;Rows.SelectedIndex=index;binding=false;}
        };
        Box("Search").TextChanged+=(s,e)=>{Label("Hint").Visibility=Show(Box("Search").Text=="");Find(0);};
        Box("Search").KeyDown+=(s,e)=>{if(e.Key==System.Windows.Input.Key.Enter){Find(Keyboard.Modifiers==ModifierKeys.Shift?-1:1);e.Handled=true;}};
        On("FindNext",()=>Find(1));On("FindPrev",()=>Find(-1));
    }
    void History(List<Snapshot> source,List<Snapshot> destination) {
        if(source.Count==0 || !Commit())return;
        if(source.Count==0)return;
        Pause();Push(destination,Lines,index);
        var entry=source.Last();source.RemoveAt(source.Count-1);
        dirty=true; Bind(entry.Lines,entry.Index);
        Say("","");Refresh();
    }
    void Change(List<Cue> lines,int pos) {
        Pause();
        Doc.Validate(lines,audio.Duration);
        if(Lines.Count>0)Push(undo,Lines,index);
        redo.Clear();dirty=true;
        Bind(lines,pos);Refresh();Say("","");
    }
    void Bind(List<Cue> lines,int pos) {
        binding=true;Lines=lines;Rows.ItemsSource=lines;binding=false; Select(pos,true);
    }
    void Select(int pos,bool seek) {
        index=pos;binding=true;Rows.SelectedIndex=pos;
        if(pos>=0)Rows.ScrollIntoView(Lines[pos]);
        binding=false;Fields();
        if(seek && pos>=0)Position(Lines[pos].Start);
        Refresh();Draw();MatchCount();
    }
    void Fields() {
        binding=true;
        Cue c=index<0?null:Lines[index];
        Box("From").Text=c==null?"":Doc.Clock(c.Start);
        Box("To").Text=c==null?"":Doc.Clock(c.End);
        Box("Words").Text=c==null?"":c.Text;
        binding=false;
    }
    bool Pending() {
        if(index<0)return false;
        var c=Lines[index];
        return Box("From").Text!=Doc.Clock(c.Start) || Box("To").Text!=Doc.Clock(c.End) || Box("Words").Text!=c.Text;
    }
    bool Commit() {
        if(!Pending())return true;
        try {
            int at=position;
            var lines=new List<Cue>(Lines);
            lines[index]=new Cue(Doc.Time(Box("From").Text),Doc.Time(Box("To").Text),Doc.Clean(Box("Words").Text));
            Change(lines,index);Position(at);
            Say("Changes applied.","已应用修改。");return true;
        } catch(InvalidDataException) {
            Say("Enter text and valid times (hh:mm:ss.fff) within the audio, without overlap.","请填写文字和有效时码（时:分:秒.毫秒），不得重叠或超出音频。");
            return false;
        }
    }
    List<int> Matches() {
        var q=Box("Search").Text;
        return q==""?new List<int>():Enumerable.Range(0,Lines.Count).Where(i=>Lines[i].Text.IndexOf(q,StringComparison.OrdinalIgnoreCase)>=0).ToList();
    }
    void MatchCount() {
        var hits=Matches();
        Label("Match").Text=Box("Search").Text==""?"":(hits.IndexOf(index)+1)+" / "+hits.Count;
    }
    void Find(int direction) {
        MatchCount();var hits=Matches();
        if(hits.Count==0 || !Commit())return;
        hits=Matches(); if(hits.Count==0)return;
        int i=hits.IndexOf(index);
        int pick=i<0?0:(i+direction+hits.Count)%hits.Count;
        Pause();Select(hits[pick],true);
    }
    void DraftIn() {
        if(audio==null){Say("Open the original audio first, then open its draft.","请先打开原录音，再打开对应草稿。");return;}
        if(!Commit())return;
        var d=new OpenFileDialog {Filter=L("Draft or subtitles","草稿或字幕")+"|*.lxc;*.srt;*.vtt"};
        if(d.ShowDialog(View)==true)Restore(d.FileName);
    }
    public void Restore(string file) {
        try {
            if(!Audio.Local(file) || new FileInfo(file).Length>16000000)throw new InvalidDataException();
            string data=File.ReadAllText(file);
            bool draft=Path.GetExtension(file).ToLowerInvariant()==".lxc";
            Change(draft?Doc.Restore(data,audio.Hash,audio.Duration):Doc.Parse(data,audio.Duration),0);
            dirty=!draft;Say("Loaded. Check the timing.","已载入，请核对时码。");
        } catch {Say("Cannot open. Check the original recording, subtitle format and times.","无法打开，请核对原录音、字幕格式和时码。");}
    }
    void SaveAs(string format) {
        if(!Commit())return;
        bool draft=format=="lxc";
        var d=new SaveFileDialog {Filter=draft?L("Draft","草稿")+"|*.lxc":L("Plain text","纯文稿")+"|*.txt|SubRip|*.srt|WebVTT|*.vtt",
            FileName=Path.GetFileNameWithoutExtension(PathName),AddExtension=true};
        if(d.ShowDialog(View)!=true)return;
        WriteFile(d.FileName,draft?"lxc":new[]{"txt","srt","vtt"}[d.FilterIndex-1]);
    }
    public bool WriteFile(string file,string format) {
        try {
            if(!Commit())return false;
            if(!Audio.Local(file) || !file.EndsWith("."+format,StringComparison.OrdinalIgnoreCase)
                || string.Equals(file,PathName,StringComparison.OrdinalIgnoreCase) || string.Equals(file,model,StringComparison.OrdinalIgnoreCase))throw new IOException();
            var data=format=="lxc"?Doc.Draft(Lines,audio.Hash):Doc.Export(Lines,format);
            if(format=="lxc" && System.Text.Encoding.UTF8.GetByteCount(data)>16000000)throw new IOException();
            Doc.Write(file,data);
            if(format=="lxc")dirty=false;
            Say("Saved "+Path.GetFileName(file),"已保存 "+Path.GetFileName(file));return true;
        } catch {Say("Save failed. Check extension, folder permissions and free space.","保存失败，请检查扩展名、写入权限和剩余空间。");return false;}
    }
    void Copy() {
        if(!Commit())return;
        try {Clipboard.SetText(Doc.Export(Lines,"txt"));Say("Transcript copied.","已复制文稿。");}
        catch {Say("Clipboard busy. Retry or export TXT.","剪贴板忙，请重试或导出 TXT。");}
    }
    void Key(object sender,KeyEventArgs e) {
        var key=e.Key==System.Windows.Input.Key.System?e.SystemKey:e.Key;
        string id=null;
        if(Keyboard.Modifiers==ModifierKeys.Control) {
            switch(key) {
                case System.Windows.Input.Key.F: Box("Search").Focus();Box("Search").SelectAll();e.Handled=true;return;
                case System.Windows.Input.Key.S:id="Save";break;
                case System.Windows.Input.Key.O:id="Open";break;
                case System.Windows.Input.Key.Space:id="Play";break;
                case System.Windows.Input.Key.Enter:id="Apply";break;
                case System.Windows.Input.Key.Z:if(!(Keyboard.FocusedElement is TextBox) || !Pending())id="Undo";break;
                case System.Windows.Input.Key.Y:if(!(Keyboard.FocusedElement is TextBox) || !Pending())id="Redo";break;
            }
        } else if(Keyboard.Modifiers==ModifierKeys.Alt) {
            if(key==System.Windows.Input.Key.Up)id="Prev";
            if(key==System.Windows.Input.Key.Down)id="Next";
        } else if(key==System.Windows.Input.Key.F4 || (Rows.IsKeyboardFocusWithin && key==System.Windows.Input.Key.Enter))id="Replay";
        else if(key==System.Windows.Input.Key.Escape && Busy)id="Cancel";
        if(id!=null && B(id).IsEnabled){B(id).RaiseEvent(new RoutedEventArgs(Button.ClickEvent));e.Handled=true;}
    }
}
