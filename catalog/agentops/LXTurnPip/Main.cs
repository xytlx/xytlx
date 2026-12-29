using System;
using System.Text;
using System.IO;
using System.Reflection;
using System.Windows;

[assembly:AssemblyVersion("0.1.1.0")]
[assembly:AssemblyFileVersion("0.1.1.0")]
[assembly:AssemblyProduct("LXTurnPip")]
[assembly:AssemblyCopyright("Copyright 2026 xytlx")]

namespace LX {
    public static class Program {
        public static string Message(string result, bool zh) {
            switch(result) {
            case "ignored": return zh ? "已忽略不支持的事件。" : "Unsupported event ignored.";
            case "invalid": return zh ? "请提供一个含有效 type 的 JSON 对象。" : "Pass one valid JSON object with a type.";
            case "muted": return zh ? "已静音。取消静音后可播放。" : "Muted. Turn off mute to play.";
            case "zero": return zh ? "音量为零，请调高音量。" : "Volume is zero. Raise it to play.";
            case "quiet": return zh ? "当前处于安静时段。" : "Quiet hours are active.";
            case "duplicate": return zh ? "已拦截重复提醒。" : "Repeat suppressed.";
            case "would-play": return zh ? "符合播放条件，模拟无声。" : "Would play. Silent simulation.";
            case "memory": return zh ? "已在内存中生成提示音，未播放。" : "Cue rendered in memory. No playback.";
            case "played": return zh ? "已播放提示音。" : "Cue played.";
            case "no-device": return zh ? "音频输出不可用，请检查 Windows 播放设备后重试。" :
                "No audio output. Check your Windows playback device and retry.";
            default: return zh ? "无法访问本地设置。请检查写入权限并重新保存。" :
                "Cannot use local storage. Check write access and save settings again.";
            }
        }
        static int Output(string text, int code) {
            try {
                byte[] b = Encoding.UTF8.GetBytes(text + Environment.NewLine);
                Stream s = Console.OpenStandardOutput();
                s.Write(b,0,b.Length); s.Flush();
            } catch { /* A detached notify process may have no stdout. */ }
            return code;
        }
        static int Help(bool zh, int code) {
            return Output("LXTurnPip 0.1.1\n" + (zh ? "用法" : "Usage") +
                "\nLXTurnPip.exe [--lang en|zh-CN] [--dry-run] [--notify] <JSON>\n" +
                "LXTurnPip.exe [--lang en|zh-CN] --help\n" +
                (zh ? "无参数打开设置。传入单个 JSON 参数，仅响应 type 为 agent-turn-complete 的事件。\n--dry-run 静默判断，使用独立的重复记录。--lang 仅对本次有效。\n退出码 0 已处理或忽略，2 输入错误，3 无音频，4 存储错误。" :
                "No arguments opens settings. Pass one JSON argument. Only type agent-turn-complete is eligible.\n--dry-run uses a separate repeat history without sound. --lang applies once.\nExit 0 processed or ignored, 2 invalid input, 3 audio unavailable, 4 storage error."),code);
        }
        [STAThread]
        public static int Main(string[] args) {
            if (args.Length==0) {
                Application app = new Application();
                return app.Run(new Panel().Window);
            }
            bool zh = Store.Chinese(), dry=false, notify=false, language=false;
            string raw=null;
            for (int i=0;i<args.Length;i++) {
                string arg=args[i];
                if (arg=="--lang" && !language && i+1<args.Length) {
                    language=true; string lang=args[++i];
                    if (lang!="en" && lang!="zh-CN") return Help(false,2);
                    zh=lang=="zh-CN";
                } else if (arg=="--help" && i==args.Length-1 && !notify && !dry) return Help(zh,0);
                else if (arg=="--dry-run" && !dry) dry=true;
                else if (arg=="--notify" && !notify) notify=true;
                else if (i==args.Length-1 && !arg.StartsWith("--")) raw=arg;
                else return Help(zh,2);
            }
            if (raw==null) return Help(zh,2);
            string outcome, key;
            try { key=Notice.Key(raw); }
            catch { return Output("invalid  "+Message("invalid",zh),2); }
            try {
                outcome="ignored";
                if (key!=null) {
                    Options o=Options.Read();
                    outcome=o.Decide(key,Options.Now,(id,n)=>Store.Reserve(id,n,dry));
                    if (outcome=="ready") outcome=dry ? "would-play" : Sound.Play(o.Level);
                }
            } catch { outcome="storage"; }
            return Output(outcome+"  "+Message(outcome,zh),outcome=="storage"?4:outcome=="no-device"?3:0);
        }
    }
}
