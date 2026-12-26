using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Runtime.InteropServices;
using Microsoft.Win32;

namespace Reedlet
{
    public sealed class Voice
    {
        public readonly string Key, Name, Locale;
        internal Voice(string key, string name, string locale)
        {
            Key = key;
            Name = name;
            Locale = locale;
        }
        public override string ToString()
        {
            return Name.Replace("Microsoft ", "").Replace(" Desktop", "") + "  ·  " + Locale;
        }
    }

    public sealed class Speech : IDisposable
    {
        const string Root = @"SOFTWARE\Microsoft\Speech\Voices\Tokens";
        const int Async = 1, Purge = 2, Plain = 16;
        readonly bool memory;
        dynamic player, stream, token;
        public bool Paused { get; private set; }
        public bool Done { get { return player == null || (bool)player.WaitUntilDone(0); } }
        public int Bytes { get { return stream == null ? 0 : ((byte[])stream.GetData()).Length; } }

        public Speech(bool memoryOnly) { memory = memoryOnly; }

        // Do not enumerate arbitrary providers or fall back to the user's default voice.
        public static List<Voice> Installed()
        {
            var list = new List<Voice>();
            try {
                using (var root = Registry.LocalMachine.OpenSubKey(Root))
                foreach (var id in root.GetSubKeyNames())
                {
                    if (!id.StartsWith("TTS_MS_", StringComparison.OrdinalIgnoreCase)) continue;
                    try {
                        using (var key = root.OpenSubKey(id))
                        using (var attr = key.OpenSubKey("Attributes"))
                        {
                            string engine = ((string)key.GetValue("CLSID")).ToUpperInvariant();
                            if (engine != "{179F3D56-1B0B-42B2-A962-59B7EF59FE1B}" &&
                                engine != "{C64501F6-E6E6-451F-A150-25D0839BC510}") continue;
                            if ((string)attr.GetValue("Vendor") != "Microsoft") continue;
                            string name = (string)attr.GetValue("Name");
                            if (!name.StartsWith("Microsoft ") || !name.EndsWith(" Desktop")) continue;
                            if (!LocalFile((string)key.GetValue("VoicePath") + ".apm") ||
                                !LocalFile((string)key.GetValue("LangDataPath"))) continue;
                            int lcid = Convert.ToInt32(((string)attr.GetValue("Language")).Split(';')[0], 16);
                            list.Add(new Voice(id, name, CultureInfo.GetCultureInfo(lcid).Name));
                        }
                    } catch (Exception) { /* Ignore partial language installations. */ }
                }
            } catch (Exception) { /* The reader can work without speech. */ }
            return list;
        }

        static bool LocalFile(string path)
        {
            string windows = Environment.GetFolderPath(Environment.SpecialFolder.Windows);
            if (String.IsNullOrEmpty(windows) || String.IsNullOrEmpty(path) ||
                !path.StartsWith(windows + @"\", StringComparison.OrdinalIgnoreCase)) return false;
            path = Path.GetFullPath(path);
            return (path.StartsWith(windows + @"\Speech\Engines\TTS\", StringComparison.OrdinalIgnoreCase) ||
                    path.StartsWith(windows + @"\Speech_OneCore\Engines\TTS\", StringComparison.OrdinalIgnoreCase))
                    && File.Exists(path);
        }

        static object Create(string id)
        {
            return Activator.CreateInstance(Type.GetTypeFromProgID("SAPI." + id, true));
        }

        public void Start(Voice voice, string text, int rate)
        {
            Stop();
            try {
                player = Create("SpVoice");
                if (memory)
                {
                    stream = Create("SpMemoryStream");
                    player.AudioOutputStream = stream;
                    if (player.AudioOutputStream == null) throw new InvalidOperationException();
                }
                token = Create("SpObjectToken");
                token.SetId(@"HKEY_LOCAL_MACHINE\" + Root + @"\" + voice.Key, "", false);
                player.Voice = token;
                if ((string)player.Voice.Id != (string)token.Id) throw new InvalidOperationException();
                player.Rate = rate;
                player.Speak(text, Async | Plain);
            } catch {
                Stop();
                throw;
            }
        }

        public void Pause() { player.Pause(); Paused = true; }
        public void Resume() { player.Resume(); Paused = false; }

        static void Release(object obj)
        {
            if (obj != null && Marshal.IsComObject(obj)) Marshal.FinalReleaseComObject(obj);
        }

        public void Stop()
        {
            try {
                if (player != null) player.Speak("", Async | Purge | Plain);
            } catch (COMException) { }
            finally {
                Paused = false;
                Release((object)player);
                Release((object)stream);
                Release((object)token);
                player = stream = token = null;
            }
        }

        public void Dispose() { Stop(); }
    }
}
