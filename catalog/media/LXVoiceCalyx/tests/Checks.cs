using System;
using System.IO;
using System.Linq;
using System.Threading;
using System.Collections.Generic;
using System.Speech.Synthesis;
using System.Speech.AudioFormat;

public static class Checks {
    public static void Assert(bool ok, string name) {
        if (!ok) throw new Exception(name);
        Console.WriteLine("PASS " + name);
    }
    static bool Reject(Action a) {
        try { a(); return false; } catch (InvalidDataException) { return true; }
    }
    public static readonly string[] English = {
        "The morning train leaves from platform seven.",
        "Please bring a notebook and a blue pencil.",
        "We will meet outside the library after lunch.",
        "Open the window and listen to the rain.",
        "Save a copy before you close the file."
    };
    public static readonly string[] Chinese = {
        "今天下午我们去公园散步。",
        "请把桌上的蓝色铅笔递给我。",
        "图书馆每天早上八点开门。",
        "下雨的时候记得带一把伞。",
        "睡觉以前请关好门窗。"
    };
    public static void Speak(string path, string line, bool chinese, bool stereo) {
        using (var voice = new SpeechSynthesizer()) {
            voice.SelectVoiceByHints(VoiceGender.Female,VoiceAge.Adult,0,
                new System.Globalization.CultureInfo(chinese ? "zh-CN" : "en-US"));
            Console.WriteLine(voice.Voice.Name);
            voice.SetOutputToWaveFile(path, new SpeechAudioFormatInfo(22050,AudioBitsPerSample.Sixteen,
                stereo?AudioChannel.Stereo:AudioChannel.Mono));
            voice.Speak(line);
        }
    }
    [STAThread] public static int Main() {
        var root = Directory.CreateDirectory(Path.Combine(Path.GetTempPath(), Guid.NewGuid().ToString("N"))).FullName;
        try {
            var cues = new List<Cue>{new Cue(7,1531,"Window & sky < 3"), new Cue(1700,3000,"灯光")};
            foreach (string format in new[]{"srt","vtt"}) {
                var text=Doc.Export(cues,format);
                var read=Doc.Parse(text,3000);
                Assert(read.Count==2 && read[0].Start==7 && read[1].End==3000 && read[0].Text==cues[0].Text && read[1].Text=="灯光",format);
            }
            Assert(Reject(()=>Doc.Validate(new[]{new Cue(0,11,"A"),new Cue(10,12,"B")},12)),"overlap");
            Assert(Reject(()=>Doc.Validate(new[]{new Cue(-1,30,"A")},50)),"negative");
            Assert(Reject(()=>Doc.Validate(new[]{new Cue(1,31,"A")},30)),"past end");
            Assert(Reject(()=>Doc.Time("00:60:20.000")),"bad time");
            Assert(Doc.Time("01:02:03.004")==3723004,"time");
            var split = Doc.Split(cues,0,6,701);
            Assert(split.Count==3 && split[1].Start==701 && cues.Count==2,"split immutable");
            Assert(Doc.Merge(split,0)[0].Text==cues[0].Text,"merge");
            var draft=Doc.Draft(cues,"abc");
            Assert(Doc.Restore(draft,"abc",3000)[0].Text==cues[0].Text && Reject(()=>Doc.Restore(draft,"xyz",3000)),"draft identity");
            string bad=Path.Combine(root,"bad.wav");
            File.WriteAllText(bad,"broken");
            Assert(Reject(()=>Audio.Decode(bad,CancellationToken.None)),"bad file");
            var silent=Audio.From(new byte[48000]);
            Assert(silent.Silent && silent.Duration==1500,"silence");
            var path=Path.Combine(root,"speech.wav");
            Speak(path,English[0],false,true);
            var clip=Audio.Decode(path,CancellationToken.None);
            Assert(clip.Duration>1000 && !clip.Silent && clip.Peaks.Max()>0,"stereo");
            var copy=Path.Combine(root,"copy.wav");
            clip.Save(copy);
            Assert(Audio.Decode(copy,CancellationToken.None).Hash==clip.Hash,"recording stream");
            Assert(Reject(()=>clip.Save(copy)),"no overwrite");
            Assert(Reject(()=>Engine.CheckModel(copy)),"reject wrong model");
            Assert(Prefs.Language("bad")=="en" && Prefs.Language("zh-CN")=="zh-CN","locales");
            return 0;
        } catch(Exception ex){Console.Error.WriteLine(ex);return 1;}
        finally {Directory.Delete(root,true);}
    }
}
