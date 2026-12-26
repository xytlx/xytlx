using System;
using System.Collections.Generic;
using System.Drawing;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Text;

namespace Tile {
    public sealed class Display {
        public readonly string Id;
        public readonly Rectangle Bounds, Work;
        public readonly int Dpi;
        public Display(string id, Rectangle bounds, Rectangle work, int dpi) {
            Id=id; Bounds=bounds; Work=work; Dpi=dpi;
        }
        // WINDOWPLACEMENT uses workspace coordinates for ordinary top-level windows.
        public Rectangle ToWorkspace(Rectangle r) {
            r.Offset(Bounds.Left-Work.Left,Bounds.Top-Work.Top);
            return r;
        }
        public Rectangle ToScreen(Rectangle r) {
            r.Offset(Work.Left-Bounds.Left,Work.Top-Bounds.Top);
            return r;
        }
    }

    public static class Layout {
        public static Display Nearest(List<Display> screens,Rectangle r) {
            return screens.OrderByDescending(d=>{
                Rectangle a=Rectangle.Intersect(r,d.Work);
                return (long)a.Width*a.Height;
            }).ThenBy(d=>{
                double x=Math.Max(0,Math.Max(d.Work.Left-r.Right,r.Left-d.Work.Right));
                double y=Math.Max(0,Math.Max(d.Work.Top-r.Bottom,r.Top-d.Work.Bottom));
                return x*x+y*y;
            }).First();
        }
        public static Rectangle Fit(Rectangle r,Display d) {
            Rectangle a=d.Work;
            int w=Math.Min(r.Width,a.Width), h=Math.Min(r.Height,a.Height);
            return new Rectangle(Math.Max(a.X,Math.Min(a.Right-w,r.X)),
                Math.Max(a.Y,Math.Min(a.Bottom-h,r.Y)),w,h);
        }
        // Split the long axis first. A partial final strip takes the full short axis.
        public static List<Rectangle> Split(Display d,int count) {
            var cells=new List<Rectangle>();
            if(count==0)return cells;
            var a=d.Work;
            bool wide=a.Width>=a.Height;
            int gap=Math.Max(1,d.Dpi/12);
            int width=wide?a.Width:a.Height, height=wide?a.Height:a.Width;
            int tracks=count==3 ? 2 : (int)Math.Ceiling(Math.Sqrt(count));
            int remaining=count;
            for(int c=0;c<tracks;c++){
                int rows=remaining/(tracks-c);
                int x=gap+(width-gap)*c/tracks;
                int w=(width-gap)*(c+1)/tracks-x;
                for(int n=0;n<rows;n++){
                    int y=gap+(height-gap)*n/rows;
                    int h=(height-gap)*(n+1)/rows-y;
                    cells.Add(wide?new Rectangle(a.X+x,a.Y+y,w,h):new Rectangle(a.X+y,a.Y+x,h,w));
                }
                remaining-=rows;
            }
            return cells;
        }
    }

    public enum State { Normal, Mini, Gone, Replaced, Blocked }
    public sealed class Item {
        public long H, Born, Tag;
        public int Pid, Thread;
        public string Title;
        public Rectangle Box, Home;
        public bool Mini, Leaving, Touched;
        internal Rectangle Last;
        internal bool WasMini, Unavailable;
        public bool Same(Item i) {
            return H==i.H && Born==i.Born && Thread==i.Thread && Pid==i.Pid;
        }
    }
    public sealed class Slot {
        public Item Window;
        public Display Screen;
        public Rectangle Target;
    }
    public interface IDesk {
        List<Display> Screens();
        long Foreground();
        bool Mark(Item i);
        void Release(Item i);
        State Read(Item i);
        bool Move(Item i,Rectangle r,Display d,bool mini);
    }

    // The write-ahead file has no titles, program names, paths or window contents.
    static class Journal {
        public static List<Item> Load(string path) {
            if(new FileInfo(path).Length>65536)throw new InvalidDataException();
            var list=new List<Item>();
            foreach(string record in File.ReadAllLines(path)){
                var a=record.Split(' ').Select(x=>long.Parse(x,CultureInfo.InvariantCulture)).ToArray();
                if(a.Length!=9 || a.Take(5).Any(x=>x<=0) || a.Skip(5).Any(x=>Math.Abs(x)>1000000)
                    || a[7]==0 || a[8]==0 || a[7]<0 || a[8]<0 || list.Any(i=>i.H==a[0]))
                    throw new InvalidDataException();
                list.Add(new Item{H=a[0],Pid=checked((int)a[1]),Thread=checked((int)a[2]),Born=a[3],Tag=a[4],
                    Home=new Rectangle((int)a[5],(int)a[6],(int)a[7],(int)a[8]),Touched=true});
            }
            if(list.Count==0)throw new InvalidDataException();
            return list;
        }
        public static void Write(string path,List<Item> items) {
            var records=items.Where(i=>i.Touched).Select(i=>string.Join(" ",new long[]{
                i.H,i.Pid,i.Thread,i.Born,i.Tag,i.Home.X,i.Home.Y,i.Home.Width,i.Home.Height
            }.Select(v=>v.ToString(CultureInfo.InvariantCulture)))).ToArray();
            if(records.Length==0){ if(File.Exists(path))File.Delete(path);return; }
            Directory.CreateDirectory(Path.GetDirectoryName(path));
            string temp=path+"."+Guid.NewGuid().ToString("N");
            try {
                using(var stream=new FileStream(temp,FileMode.CreateNew,FileAccess.Write,FileShare.None)){
                    byte[] b=Encoding.ASCII.GetBytes(string.Join("\n",records));
                    stream.Write(b,0,b.Length);stream.Flush(true);
                }
                if(File.Exists(path))File.Replace(temp,path,null);
                else File.Move(temp,path);
            } finally {if(File.Exists(temp))File.Delete(temp);}
        }
    }

    public sealed class Session {
        readonly IDesk desk;
        readonly List<Item> sleeping=new List<Item>();
        public int AwaitingWake {get{return sleeping.Count;}}
        void Save(){Journal.Write(file,Items.Concat(sleeping).ToList());}
        void ClearSleeping(){
            foreach(var item in sleeping)desk.Release(item);
            sleeping.Clear();
        }
        readonly string file;
        string signature;
        public readonly List<Item> Items=new List<Item>();
        public List<Display> Displays {get;private set;}
        public string Mode {get;private set;}
        public string Reason {get;private set;}
        public bool Restoring {get;private set;}
        public bool CanEdit {get{return Mode=="preview" || Mode=="live";}}
        public Session(IDesk desk,string file) {
            this.desk=desk;this.file=file;
            Displays=desk.Screens();Mode="preview";Reason="";
            if(File.Exists(file)) {
                try {Items.AddRange(Journal.Load(file));Mode="recover";}
                catch {Mode="damaged";}
            }
        }
        public static string Key(List<Display> screens) {
            return string.Join("|",screens.Select(d=>d.Id+d.Bounds+d.Work+d.Dpi));
        }
        public List<Slot> Plan(){
            var result=new List<Slot>();
            if(Displays.Count==0)return result;
            foreach(var group in Items.Where(x=>!x.Mini && !x.Leaving)
                .GroupBy(x=>Layout.Nearest(Displays,x.Touched?x.Home:x.Box))){
                var zones=Layout.Split(group.Key,group.Count());
                result.AddRange(group.Select((item,j)=>new Slot{Window=item,Screen=group.Key,Target=zones[j]}));
            }
            return result;
        }
        public void Add(Item i){
            if(!CanEdit || Items.Any(x=>x.H==i.H))return;
            foreach(var old in sleeping.Where(x=>x.H==i.H).ToArray()){
                desk.Release(old);sleeping.Remove(old);
                try{Save();}catch{Pause("storage");return;}
            }
            if(!desk.Mark(i)){Pause("blocked");return;}
            i.Leaving=i.Touched=i.WasMini=i.Unavailable=false;
            Items.Add(i);
            Reason="";
        }
        public void Remove(Item i){
            if(!CanEdit)return;
            i.Leaving=true;
            if(!i.Touched)Forget(i);
        }
        void Forget(Item i){
            desk.Release(i);Items.Remove(i);
            if(i.Touched)Save();
        }
        public void Start(){
            if(Mode!="preview" || !Items.Any(i=>!i.Mini))return;
            signature=Key(Displays);Mode="live";Reason="";
        }
        public void Stop(){
            if(Mode=="damaged" || Mode=="restore")return;
            Restoring=true;Mode="restore";Reason="";
            foreach(var i in Items)i.Leaving=true;
        }
        public void Discard(){
            if(Mode!="damaged" && Mode!="recover" && Mode!="paused")return;
            try{
                if(File.Exists(file)) File.Delete(file);
                foreach(var i in Items)desk.Release(i);
                ClearSleeping();Items.Clear();Mode="preview";Reason="discarded";Restoring=false;
            } catch {Reason="storage";}
        }
        public void Pause(string why){Mode="paused";Reason=why;}
        static bool Match(Rectangle a,Rectangle b){
            return Math.Abs(a.Left-b.Left)<=2 && Math.Abs(a.Top-b.Top)<=2 &&
                Math.Abs(a.Right-b.Right)<=2 && Math.Abs(a.Bottom-b.Bottom)<=2;
        }
        void Place(Item i,Rectangle r,Display d) {
            if(!i.Touched){
                i.Home=i.Box;
                i.Touched=true;
                try {Save();}
                catch {i.Touched=false;Pause("storage");return;}
            }
            if(Key(desk.Screens())!=Key(Displays)){Pause("display");return;}
            long before=desk.Foreground();
            bool minimized=i.Mini;
            bool ok=desk.Move(i,r,d,minimized);
            if(before!=desk.Foreground()){Pause("focus");return;}
            if(!ok){Pause("position");return;}
            State state=desk.Read(i);
            if(state!=(minimized?State.Mini:State.Normal) || !Match(i.Box,r) ||
                !d.Work.Contains(i.Box)){Pause("position");return;}
            i.Last=i.Box;
        }
        // A dispatcher turn makes at most one bounded native placement. Stop can
        // interrupt a long reflow without waiting for every other target.
        public void Pulse(){
            try {Step();}
            catch(IOException){Pause("storage");}
            catch(UnauthorizedAccessException){Pause("storage");}
            catch {Pause("blocked");}
        }
        // Some clients cache their tiled bounds and reapply them on first wake.
        // Correct only that exact stale rectangle, once, while this app remains open.
        bool CheckWake(){
            foreach(var i in sleeping.ToArray()){
                var state=desk.Read(i);
                if(state==State.Mini || state==State.Blocked)continue;
                sleeping.Remove(i);
                if(state==State.Normal && Match(i.Last,i.Box)){
                    var display=Layout.Nearest(Displays,i.Home);
                    i.Mini=false;
                    Place(i,Layout.Fit(i.Home,display),display);
                    if(Mode=="paused"){Items.Add(i);return true;}
                    desk.Release(i);
                    Save();
                    return true;
                }
                desk.Release(i);
                Save();
            }
            return false;
        }
        void Step(){
            Displays=desk.Screens();
            if(!CanEdit && Mode!="restore")return;
            if(Displays.Count==0 || (Mode=="live" && signature!=Key(Displays))){Pause("display");return;}
            if(CanEdit && CheckWake())return;
            foreach(var i in Items.ToArray()){
                var state=desk.Read(i);
                if(state==State.Gone || state==State.Replaced){
                    Forget(i);
                    if(state==State.Replaced && Mode!="restore"){Pause("identity");return;}
                    continue;
                }
                if(state==State.Blocked){
                    // A closing window can be disabled or hidden one sample before
                    // destruction. Freeze all writes and sample once more.
                    if(Mode=="live" && !i.Unavailable){i.Unavailable=true;return;}
                    if(i.Leaving && !i.Touched){Forget(i);continue;}
                    if(i.Leaving && Mode=="restore")continue;
                    Pause("blocked");return;
                }
                i.Unavailable=false;
                i.Mini=state==State.Mini;
                if(i.Leaving){
                    if(i.Touched){
                        Rectangle previous=i.Box;
                        Display d=Layout.Nearest(Displays,i.Home);
                        Rectangle target=Layout.Fit(i.Home,d);
                        if(i.Box!=target)Place(i,target,d);
                        if(Mode=="paused")return;
                        if(i.Mini && previous!=target){
                            i.Last=previous;
                            sleeping.Add(i);Items.Remove(i);Save();
                            return;
                        }
                    }
                    Forget(i);return;
                }
                if(i.Touched && !i.Mini && !i.WasMini && !Match(i.Box,i.Last)){Pause("position");return;}
                if(!i.Mini && i.WasMini)i.Last=i.Box;
                i.WasMini=i.Mini;
            }
            if(Mode=="restore" || (Mode=="live" && Items.Count==0)){
                if(Items.Count>0){Pause("blocked");return;}
                Save();
                Mode="preview";Reason="restored";Restoring=false;return;
            }
            if(Mode!="live")return;
            var plan=Plan();
            if(plan.Any(z=>z.Target.Width<160 || z.Target.Height<100)){Pause("space");return;}
            foreach(var cell in plan){
                var i=cell.Window;
                if(!i.Touched || !Match(i.Box,cell.Target)){
                    Place(i,cell.Target,cell.Screen);return;
                }
            }
        }
    }
}
