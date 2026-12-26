using System.Collections.Generic;
using System.IO;
using System.Reflection;
using System.Web.Script.Serialization;

namespace Ferry
{
    public static class Labels
    {
        internal static Stream Resource(string name)
        {
            return typeof(Labels).Assembly.GetManifestResourceStream(name);
        }
        static readonly Dictionary<string, Dictionary<string,string>> texts;
        static Labels()
        {
            using (var r = new StreamReader(Resource("labels.json")))
                texts = new JavaScriptSerializer().Deserialize<Dictionary<string, Dictionary<string,string>>>(r.ReadToEnd());
        }
        public static string Get(string key,bool zh) { return texts[zh ? "zh-CN" : "en"][key]; }
    }
}
