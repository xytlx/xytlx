using System;
using System.IO;
using System.Text;
using System.Linq;
using System.Collections.Generic;
using System.Globalization;
using System.Security.Cryptography;

namespace Kalmia {
    public sealed class Events {
        public readonly Photos Data;
        public int Gap {get;private set;}
        long sequence;
        public long Revision {get;private set;}
        public List<int> Groups {get;private set;}
        Dictionary<int,string> names=new Dictionary<int,string>();
        readonly List<Events> history=new List<Events>();
        public bool CanUndo {get{return history.Count>0;}}
        public Events(Photos data,int gap){Data=data;Group(gap);}
        void Group(int gap){
            if(gap<1 || gap>525600)throw new ArgumentOutOfRangeException();
            Gap=gap;Groups=new List<int>();names=new Dictionary<int,string>();
            for(int i=0;i<Data.Dated;i++)
                if(i==0 || Data.Items[i].When.Value-Data.Items[i-1].When.Value>TimeSpan.FromMinutes(gap))Groups.Add(i);
        }
        public int Index(int i){
            if(i<0 || i>=Data.Dated)return -1;
            int k=Groups.BinarySearch(i);return k<0?~k-1:k;
        }
        public int End(int k){return k+1<Groups.Count?Groups[k+1]:Data.Dated;}
        public string Name(int i){
            int k=Index(i);string name;
            return k>=0 && names.TryGetValue(Groups[k],out name)?name:"";
        }
        void Remember(){
            if(history.Count>=40)history.RemoveAt(0);
            var copy=(Events)MemberwiseClone();
            copy.Groups=new List<int>(Groups);copy.names=new Dictionary<int,string>(names);
            history.Add(copy);Revision=++sequence;
        }
        public void Undo(){
            if(!CanUndo)return;
            var old=history[history.Count-1];history.RemoveAt(history.Count-1);
            Groups=old.Groups;names=old.names;Gap=old.Gap;Revision=old.Revision;
        }
        public void Regroup(int gap){
            if(gap<1 || gap>525600)throw new ArgumentOutOfRangeException();
            Remember();Group(gap);
        }
        public void Split(int i){
            int k=Index(i);
            if(k<0 || i==Groups[k])throw new InvalidOperationException();
            Remember();Groups.Insert(k+1,i);
        }
        public void Merge(int i){
            int k=Index(i);if(k<1)throw new InvalidOperationException();
            Remember();names.Remove(Groups[k]);Groups.RemoveAt(k);
        }
        public void Rename(int i,string name){
            int k=Index(i);
            if(k<0 || name.Length>100 || name.Any(char.IsControl))throw new InvalidOperationException();
            Remember();names[Groups[k]]=name.Trim();
        }
        // A snapshot binds boundaries to the ordered inputs, without embedding the images.
        static string Signature(Photos data){
            using(var sha=SHA256.Create())using(var sink=new CryptoStream(Stream.Null,sha,CryptoStreamMode.Write))
            using(var w=new BinaryWriter(sink,Encoding.UTF8)){
                foreach(var p in data.Items){
                    w.Write(p.Key); w.Write(p.Bytes);w.Write(p.Modified);
                    w.Write(p.When.GetValueOrDefault().Ticks);w.Write(p.Offset);w.Write(p.Rotation);
                }
                w.Flush();sink.FlushFinalBlock();return Convert.ToBase64String(sha.Hash);
            }
        }
        const string Header="LXEventKalmia/1";
        public static string RootOf(string file){
            Photos.Local(file);
            using(var r=File.OpenText(file)){
                if(r.ReadLine()!=Header)throw new InvalidDataException();
                string folder=r.ReadLine();
                Photos.Local(folder);
                return Path.GetFullPath(folder);
            }
        }
        public static Events Open(string file,Photos data){
            if(RootOf(file)!=data.Root)throw new InvalidDataException();
            using(var r=File.OpenText(file)){
                if(r.ReadLine()!=Header || r.ReadLine()!=data.Root || r.ReadLine()!=Signature(data))throw new InvalidDataException();
                var book=new Events(data,int.Parse(r.ReadLine(),CultureInfo.InvariantCulture));
                book.Groups.Clear();
                string row;int last=-1;
                while((row=r.ReadLine())!=null){
                    var parts=row.Split('\t');
                    int i=int.Parse(parts[0],CultureInfo.InvariantCulture);
                    if(parts.Length!=2 || i<=last || i>=data.Dated || (last<0 && i!=0) ||
                       parts[1].Length>100 || parts[1].Any(char.IsControl))throw new InvalidDataException();
                    book.Groups.Add(i);book.names[i]=parts[1];last=i;
                }
                if(data.Dated>0 && last<0)throw new InvalidDataException();
                return book;
            }
        }
        public void Save(string path){
            Write(path,".kalmia",w=>{
                w.WriteLine(Header);w.WriteLine(Data.Root);w.WriteLine(Signature(Data));w.WriteLine(Gap);
                foreach(int start in Groups)w.WriteLine(start.ToString(CultureInfo.InvariantCulture)+"\t"+Name(start));
            });
        }
        static string Cell(string s){
            string t=s.TrimStart();
            if(t.Length>0 && "=+-@＝＋－＠".Contains(t[0]))s="'"+s;
            return "\""+s.Replace("\"","\"\"")+"\"";
        }
        public void Export(string path,bool zh){
            Write(path,".csv",w=>{
                w.WriteLine(zh?"事件编号,事件名称,相对路径,拍摄时间,时区偏移,时间来源":"Event,Title,Relative path,Capture time,UTC offset,Source");
                int i=0;
                foreach(var p in Data.Items){
                    int k=Index(i);
                    w.WriteLine(String.Join(",",new[]{k<0?"":(k+1).ToString("D3"),Name(i),p.Key,
                        p.When.HasValue?p.When.Value.ToString("yyyy-MM-dd HH:mm:ss",CultureInfo.InvariantCulture):"",
                        p.Offset==""?"":"UTC"+p.Offset,k<0?(zh?"无日期":"Undated"):"EXIF DateTimeOriginal"}.Select(Cell)));
                    i++;
                }
            });
        }
        static void Write(string path,string ext,Action<StreamWriter> content){
            path=Path.GetFullPath(path);
            if(!string.Equals(Path.GetExtension(path),ext,StringComparison.OrdinalIgnoreCase))throw new IOException();
            string parent=Path.GetDirectoryName(path);
            Photos.Local(parent);
            if(File.Exists(path))Photos.Local(path);
            string temp=Path.Combine(parent,Guid.NewGuid().ToString("N")+".tmp");
            using(var s=new FileStream(temp,FileMode.CreateNew,FileAccess.Write,FileShare.None)){
                try{using(var writer=new StreamWriter(s,new UTF8Encoding(true)))content(writer);}
                catch{s.Dispose();File.Delete(temp);throw;}
            }
            try{
                if(File.Exists(path))File.Replace(temp,path,null);
                else File.Move(temp,path);
            }finally{if(File.Exists(temp))File.Delete(temp);}
        }
    }
}
