using System;
using System.Collections.Generic;
using System.IO;
using System.Web.Script.Serialization;
using System.Reflection;

namespace Tile {
    public sealed class Words {
        public string Code {get;private set;}
        readonly Dictionary<string,Dictionary<string,string>> entries;
        public Words(string dir){
            using(var sr=new StreamReader(typeof(Words).Assembly.GetManifestResourceStream("messages")))
                entries=new JavaScriptSerializer().Deserialize<Dictionary<string,Dictionary<string,string>>>(sr.ReadToEnd());
            Code="en";
            try{Select(File.ReadAllText(Path.Combine(dir,"language")));}catch(IOException){}catch(UnauthorizedAccessException){}
        }
        public void Select(string code){Code=code=="zh-CN"?code:"en";}
        public static bool Save(string dir,string code){
            try {
                Directory.CreateDirectory(dir);
                File.WriteAllText(Path.Combine(dir,"language"),code);
                return true;
            } catch(IOException){return false;} catch(UnauthorizedAccessException){return false;}
        }
        public string T(string key,params object[] values){
            return string.Format(entries[Code][key],values);
        }
    }
}
