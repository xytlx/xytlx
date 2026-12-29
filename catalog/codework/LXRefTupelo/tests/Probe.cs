using System;
using System.IO;
using System.Linq;
using System.Text;
using Tupelo;

class Probe
{
    static int Main(string[] args)
    {
        Console.OutputEncoding = new UTF8Encoding(false);
        try
        {
            var r = History.Open(args[0]);
            foreach (var v in r.Refs) Console.WriteLine("ref " + v.Name);
            if (args.Length == 1) return 0;
            var s = r.Compare(r.Refs.Single(t => t.Name == args[1]), r.Refs.Single(t => t.Name == args[2]));
            Console.WriteLine("shallow " + s.Shallow);
            foreach (var item in s.All)
            {
                Console.WriteLine(item.Side + " " + item.Id + " " + item.Match + " " + String.Join(",",item.Parents));
                if (args.Length >= 4 && args[3] == "files")
                    foreach (var f in r.Files(item)) Console.WriteLine("file " + item.Id + " " + f);
            }
            if (args.Length >= 5) s.Save(args[4], true);
            return 0;
        }
        catch (Exception ex) { Console.WriteLine("error " + ex.Message); return 2; }
    }
}