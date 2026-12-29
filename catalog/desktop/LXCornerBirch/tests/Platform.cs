using System;
using System.IO;
using System.Linq;
using Birch;

partial class Checks {
    static partial void CheckPlatform(string dir,string[] args) {
        var real=Native.Displays();
        Verify(real.Length>0 && real.Any(d=>d.Main),"actual display enumeration");
        foreach(var d in real) {
            Console.WriteLine("REAL x={0} y={1} width={2} height={3} dpi={4} primary={5}",d.X,d.Y,d.W,d.H,d.Dpi,d.Main);
            Verify(d.Id.Length==64 && d.Hit(d.X,d.Y)==0,"interface digest and physical origin");
        }
        Verify(Native.TaskView.StartsWith("shell:::"),"fixed shell target");
        var p=new Prefs();
        int calls=0;
        Rule observed=null;
        var watch=new Watch(p,r=>{calls++;observed=r;});
        watch.Layout(new[]{Left,Right});
        p.Set(Left.Key(0),ActionKind.Tasks,null);
        p.Set(Right.Key(3),ActionKind.Desktop,null);
        watch.Sample(0,100,50,false);
        watch.Sample(30,-1920,-200,false);
        watch.Sample(530,-1920,-200,false);
        Verify(calls==1 && observed.Kind==ActionKind.Tasks,"simulated monitor A to probe");
        watch.Sample(600,100,200,false);
        watch.Sample(2100,2559,1439,false);
        watch.Layout(new[]{Left});
        watch.Sample(2600,2559,1439,false);
        Verify(calls==1,"unplug during dwell");
        var moved=new Display(Right.Id,-2560,0,2560,1440,144,false);
        watch.Layout(new[]{moved});
        watch.Sample(2630,400,5,false);
        watch.Sample(2700,-1,1439,true);
        watch.Sample(3200,-1,1439,false);
        Verify(calls==1,"fullscreen holds until exit");
        watch.Sample(3250,-200,500,false);
        watch.Sample(3300,-1,1439,false);
        watch.Sample(3800,-1,1439,false);
        Verify(calls==2 && observed.Kind==ActionKind.Desktop,"reconnected in new position");
        p.Paused=true;
        watch.Sample(3900,-200,500,false);
        watch.Sample(5500,-1,1439,false);
        watch.Sample(6000,-1,1439,false);
        Verify(calls==2,"no probe in pause");
        Verify(!Native.Perform(new Rule{Kind=(ActionKind)99}) &&
               !Native.Perform(new Rule{Kind=ActionKind.Folder,Path=Path.Combine(dir,"absent")}),"invalid actions rejected before dispatch");
        int postOff=0;
        p.Paused=false;
        var second=new Watch(p,r=>{postOff++;});
        second.Layout(new[]{Right});
        second.Sample(0,200,100,false);
        second.Sample(50,0,0,false);
        second.Sample(550,0,0,false);
        second.Sample(600,200,100,false);
        second.Sample(640,2559,1439,false);
        second.Sample(1140,2559,1439,false);
        Verify(postOff==1,"disabled corner never consumes cooldown");
        string method;
        object[] parameters;
        Verify(Native.Resolve(new Rule{Kind=ActionKind.Desktop,Path="ignored"},out method,out parameters)
            && method=="ToggleDesktop" && parameters.Length==0,"desktop request has no arguments");
        Verify(Native.Resolve(new Rule{Kind=ActionKind.Tasks,Path="ignored"},out method,out parameters)
            && method=="Open" && parameters.Length==1 && (string)parameters[0]==Native.TaskView,"fixed task view request");
        string folder=Directory.CreateDirectory(Path.Combine(dir,"Folder 甲 & Beta")).FullName;
        Verify(Native.Resolve(new Rule{Kind=ActionKind.Folder,Path=folder},out method,out parameters)
            && method=="Open" && parameters.Length==1 && (string)parameters[0]==folder,"folder preserved as single argument");
        Directory.Delete(folder);
        Verify(!Native.Resolve(new Rule{Kind=ActionKind.Folder,Path=folder},out method,out parameters),"deleted folder blocked at action time");
        CheckWindow(dir,real,args);
    }
    static partial void CheckWindow(string dir,Display[] real,string[] args);
}
