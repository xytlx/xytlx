using System;
using System.IO;
using System.Collections.Generic;
using System.Globalization;
using System.Text;
using System.Threading;
using System.Security.Cryptography;
using System.Runtime.InteropServices;

namespace LX {
    public sealed class Options {
        public int Level = 35, Start = 1320, End = 420, Seconds = 15;
        public bool Mute, Quiet;

        public string Block(int minute) {
            if (Mute) return "muted";
            if (Level == 0) return "zero";
            if (Quiet && (Start < End ? minute >= Start && minute < End : minute >= Start || minute < End))
                return "quiet";
            return "ready";
        }
        public string Decide(string key, int minute, Func<string,int,bool> reserve) {
            if (key==null) return "ignored";
            string rule=Block(minute);
            if (rule!="ready" || Seconds==0) return rule;
            return reserve(key,Seconds) ? "ready" : "duplicate";
        }
        public static int Now {
            get { return (int)DateTime.Now.TimeOfDay.TotalMinutes; }
        }
        public static string Clock(int t) {
            return (t / 60).ToString("00", CultureInfo.InvariantCulture) + ":" +
                (t % 60).ToString("00", CultureInfo.InvariantCulture);
        }
        public static int Minutes(string value) {
            DateTime t;
            return DateTime.TryParseExact(value, "HH:mm", CultureInfo.InvariantCulture,
                DateTimeStyles.None, out t) ? t.Hour * 60 + t.Minute : -1;
        }
        public override string ToString() {
            return String.Format(CultureInfo.InvariantCulture, "1 {0} {1} {2} {3} {4} {5}",
                Level, Mute ? 1 : 0, Quiet ? 1 : 0, Start, End, Seconds);
        }
        public static Options Read() {
            string s = Store.Read("settings");
            if (s == null) return new Options();
            string[] f = s.Split(' ');
            if (f.Length != 7) throw new FormatException();
            Options o = new Options { Level = Int32.Parse(f[1]), Mute = f[2] == "1", Quiet = f[3] == "1",
                Start = Int32.Parse(f[4]), End = Int32.Parse(f[5]), Seconds = Int32.Parse(f[6]) };
            if (s != o.ToString() || o.Level < 0 || o.Level > 100 || o.Seconds < 0 || o.Seconds > 300 ||
                o.Start < 0 || o.End < 0 || o.Start >= 1440 || o.End >= 1440 || (o.Quiet && o.Start == o.End))
                throw new FormatException();
            return o;
        }
    }

    public static class Store {
        static string Home {
            get {
                string local = Environment.GetEnvironmentVariable("LXTURNPIP_HOME");
                if (!String.IsNullOrEmpty(local)) return Path.GetFullPath(local);
                local = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
                if (String.IsNullOrEmpty(local)) throw new IOException();
                return Path.Combine(local, "LXTurnPip");
            }
        }
        public static string Read(string name) {
            string root = Home;
            if (File.Exists(root)) throw new IOException();
            try {
                using (FileStream f = File.Open(Path.Combine(root, name), FileMode.Open, FileAccess.Read,
                        FileShare.Read | FileShare.Delete)) {
                    if (f.Length > 131072) throw new IOException();
                    using (StreamReader r = new StreamReader(f, Encoding.UTF8)) return r.ReadToEnd();
                }
            } catch (FileNotFoundException) { return null; }
              catch (DirectoryNotFoundException) { return null; }
        }
        public static bool Chinese() {
            try { return Read("language") == "zh-CN"; } catch { return false; }
        }
        public static void Write(string name, string data) {
            string root = Home;
            Directory.CreateDirectory(root);
            string dest = Path.Combine(root, name), tmp = dest + "." + Guid.NewGuid().ToString("N");
            try {
                File.WriteAllText(tmp, data, new UTF8Encoding(false));
                if (File.Exists(dest)) File.Replace(tmp, dest, null);
                else File.Move(tmp, dest);
            } finally { if (File.Exists(tmp)) File.Delete(tmp); }
        }
        static FileStream Lock(string path) {
            for (int i=0;; ++i) {
                try { return File.Open(path, FileMode.OpenOrCreate, FileAccess.ReadWrite, FileShare.None); }
                catch (IOException) { if (i >= 150) throw; Thread.Sleep(12); }
            }
        }
        // Reserve under an exclusive file lock before attempting audio. No message data crosses this boundary.
        public static bool Reserve(string key, int seconds, bool dry) {
            if (seconds == 0) return true;
            string name = dry ? "simulation" : "recent";
            Directory.CreateDirectory(Home);
            using (Lock(Path.Combine(Home, name + ".lock"))) {
                long now = DateTime.UtcNow.Ticks;
                string old = Read(name) ?? "";
                List<string> kept = new List<string>();
                foreach (string line in old.Split(new char[]{'\n'}, StringSplitOptions.RemoveEmptyEntries)) {
                    long t;
                    if (line.Length < 66 || line[64]!=' ' || !Int64.TryParse(line.Substring(65),
                        NumberStyles.None, CultureInfo.InvariantCulture, out t)) throw new IOException();
                    if (t > now || now-t >= TimeSpan.TicksPerSecond*seconds) continue;
                    if (line.Substring(0,64) == key) return false;
                    kept.Add(line);
                }
                if (kept.Count >= 1024) throw new IOException();
                kept.Add(key + " " + now.ToString(CultureInfo.InvariantCulture));
                Write(name, String.Join("\n", kept));
                return true;
            }
        }
    }

    // Validate a bounded JSON object; capture only three top-level strings. No object deserialization.
    public sealed class Notice {
        readonly string json;
        int pos;
        string thread = "", turn = "", kind;
        Notice(string raw) { json = raw; }
        char Peek { get { return pos < json.Length ? json[pos] : '\0'; } }
        void Space() { while (" \t\n\r".IndexOf(Peek) >= 0) pos++; }
        bool Eat(char ch) { if (Peek != ch) return false; pos++; return true; }
        void Need(char ch) { if (!Eat(ch)) throw new FormatException(); }
        string Quoted(bool keep) {
            Need('"');
            StringBuilder b = keep ? new StringBuilder() : null;
            while (!Eat('"')) {
                char ch = Peek;
                if (ch < ' ') throw new FormatException();
                pos++;
                if (ch == '\\') {
                    ch = Peek; pos++;
                    if (ch == 'u') {
                        int u = 0;
                        for (int i=0; i<4; ++i) {
                            int n = "0123456789abcdefABCDEF".IndexOf(Peek);
                            if (n < 0) throw new FormatException();
                            u = u * 16 + (n>=16 ? n-6 : n); pos++;
                        }
                        ch = (char)u;
                    } else {
                        int n = "\"\\/bfnrt".IndexOf(ch);
                        if (n < 0) throw new FormatException();
                        ch = "\"\\/\b\f\n\r\t"[n];
                    }
                }
                if (keep) b.Append(ch);
            }
            return keep ? b.ToString() : null;
        }
        void Digits() {
            int a = pos;
            while (Peek >= '0' && Peek <= '9') pos++;
            if (pos == a) throw new FormatException();
        }
        void Value(int depth) {
            if (depth > 32) throw new FormatException();
            Space();
            if (Peek == '"') Quoted(false);
            else if (Peek == '{') ObjectFields(depth);
            else if (Eat('[')) {
                Space();
                if (Eat(']')) return;
                do { Value(depth+1); Space(); } while (Eat(','));
                Need(']');
            } else if (Peek == 't' || Peek == 'f' || Peek == 'n') {
                foreach (char c in (Peek == 't' ? "true" : Peek == 'f' ? "false" : "null")) Need(c);
            } else {
                Eat('-'); if (!Eat('0')) Digits();
                if (Eat('.')) Digits();
                if (Eat('e') || Eat('E')) { if (!Eat('+')) Eat('-'); Digits(); }
            }
        }
        void ObjectFields(int depth) {
            Need('{'); Space();
            if (Eat('}')) return;
            HashSet<string> names = depth==0 ? new HashSet<string>(StringComparer.Ordinal) : null;
            do {
                Space();
                string k = Quoted(depth==0);
                if (depth==0 && !names.Add(k)) throw new FormatException();
                Space(); Need(':'); Space();
                if (k=="type") kind = Quoted(true);
                else if (k=="thread-id") thread = Quoted(true);
                else if (k=="turn-id") turn = Quoted(true);
                else Value(depth+1);
                Space();
            } while (Eat(','));
            Need('}');
        }
        public static string Key(string raw) {
            if (String.IsNullOrEmpty(raw) || raw.Length>32767) throw new FormatException();
            Notice n = new Notice(raw);
            n.Space(); n.ObjectFields(0); n.Space();
            if (n.pos!=raw.Length || String.IsNullOrWhiteSpace(n.kind)) throw new FormatException();
            if (n.kind!="agent-turn-complete") return null;
            byte[] ids = new UTF8Encoding(false,true).GetBytes(n.thread.Length.ToString(CultureInfo.InvariantCulture)
                + ":" + n.thread + n.turn);
            using (SHA256 sha = SHA256.Create())
                return BitConverter.ToString(sha.ComputeHash(ids)).Replace("-", "");
        }
    }

    public static class Sound {
        [DllImport("winmm.dll", EntryPoint="PlaySoundW", ExactSpelling=true)]
        [DefaultDllImportSearchPaths(DllImportSearchPath.System32)]
        static extern bool PlaySound(byte[] wave, IntPtr module, uint flags);

        public static byte[] Wave(int level) {
            const int rate=48000, samples=11520;
            using (MemoryStream stream = new MemoryStream())
            using (BinaryWriter w = new BinaryWriter(stream)) {
                w.Write(Encoding.ASCII.GetBytes("RIFF")); w.Write(36+2*samples);
                w.Write(Encoding.ASCII.GetBytes("WAVEfmt ")); w.Write(16);
                w.Write((short)1); w.Write((short)1); w.Write(rate); w.Write(rate*2);
                w.Write((short)2); w.Write((short)16);
                w.Write(Encoding.ASCII.GetBytes("data")); w.Write(2*samples);
                for (int i=0;i<samples;i++) {
                    double t=(double)i/rate;
                    double envelope=Math.Min(1,t/.006)*Math.Exp(-18*t)*Math.Min(1,(.24-t)/.018);
                    double phase=2*Math.PI*(760*t+5*(1-Math.Exp(-55*t)));
                    w.Write((short)(250*level*envelope*Math.Sin(phase)));
                }
                return stream.ToArray();
            }
        }
        public static string Play(int level) {
            if (level <= 0 || level>100) return "zero";
            try {
                byte[] wave = Wave(level);
                string mode = Environment.GetEnvironmentVariable("LXTURNPIP_AUDIO");
                if (mode=="memory") return "memory";
                if (mode=="unavailable") return "no-device";
                // SND_MEMORY | SND_NODEFAULT. Synchronous so the one-shot process owns its PCM until return.
                return PlaySound(wave, IntPtr.Zero, 6) ? "played" : "no-device";
            } catch { return "no-device"; }
        }
    }
}
