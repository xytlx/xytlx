
using System;
using System.IO;
using System.Linq;
using System.Diagnostics;
using System.Text;
using System.Collections.Generic;
using LX;

class Test {
    const string P = "src/春 notes.txt", U = "other.md", B = "bytes.bin";
    static string root, exe;
    static Repo repo;
    static string FileAt(string p) { return Path.Combine(root, p); }
    static byte[] Raw(string path) { return File.ReadAllBytes(FileAt(path)); }
    static void Put(string path, string value) { File.WriteAllText(FileAt(path), value); }
    static void Check(bool good, string label) {
        if (!good) throw new Exception("Failed: " + label);
        Console.WriteLine("PASS " + label);
    }
    static string G(string args) {
        var info = new ProcessStartInfo(exe, "-c core.hooksPath=NUL -c core.fsmonitor=false " + args) {
            WorkingDirectory=root, UseShellExecute=false, RedirectStandardOutput=true,
            StandardOutputEncoding=Encoding.UTF8, CreateNoWindow=true };
        using (var p=Process.Start(info)) {
            var output=p.StandardOutput.ReadToEnd();
            p.WaitForExit();
            if (p.ExitCode!=0) throw new Exception(args);
            return output;
        }
    }
    static string Digest() {
        return G("show-ref") + G("ls-files --stage") +
            string.Join("|",new[]{P,U,B,"scratch.txt",".git/index"}.Select(
                p=>File.Exists(FileAt(p)) ? Convert.ToBase64String(Raw(p)) : "-"));
    }
    static void Deny(Action fn, string label) {
        var before=Digest(); bool failed=false;
        try { fn(); } catch(Guard e) { failed=true; Console.WriteLine("Blocked " + e.Message); }
        Check(failed && before==Digest(),label);
    }
    static void Main() {
        root=Path.Combine(Path.GetTempPath(),"LX test "+Guid.NewGuid().ToString("N"));
        Directory.CreateDirectory(FileAt("src"));
        exe=Environment.GetEnvironmentVariable("LX_TEST_GIT");
        if (string.IsNullOrEmpty(exe)) throw new Exception("Set LX_TEST_GIT to an absolute Git path");
        try {
            G("init -q -b main"); G("config user.name Tester"); G("config user.email git@example.invalid");
            G("config core.autocrlf false");
            Put(P,"base\n"); Put(U,"base\n"); Put(B,"bin"); G("add ."); G("commit -qm base");
            var head=G("rev-parse HEAD");
            Put(P,"index\n"); Put(U,"other staged\n"); G("add ."); Put(U,"other work\n");
            Put(P,"work\r\n"); Put("scratch.txt","untracked");
            File.WriteAllBytes(FileAt(B),new byte[]{0,255,127,13,10});
            Directory.CreateDirectory(FileAt(".git/hooks"));
            Put(".git/hooks/reference-transaction","#!/bin/sh\nexit 1\n");
            repo=new Repo(root,exe);
            var original=Digest(); var state=repo.Scan();
            var plan=repo.Save(state,new[]{P,B},"同名 // draft");
            Check(original==Digest() && plan.Items.Count==2,"read-only preview");
            Deny(()=>repo.Save(state,new[]{"scratch.txt"},"test"),"no untracked removal");
            Put(P,"edit\r\n"); Deny(()=>repo.Apply(plan),"same length edit after preview");
            Put(P,"work\r\n"); var idx=G("ls-files --stage"); var bytes=Raw(P); var bin=Raw(B);
            repo.Apply(repo.Save(repo.Scan(),new[]{P,B},"同名 // draft"));
            var id=G("rev-parse refs/stash").Trim();
            Check(G("rev-parse HEAD")==head && G("show stash^2:other.md")=="base\n" &&
                G("show stash:other.md")=="base\n" && G("show stash^2:\""+P+"\"")=="index\n",
                "stash excludes unrelated staged and working bytes");
            Check(G("show :other.md")=="other staged\n" && File.ReadAllText(FileAt(U))=="other work\n" &&
                G("show :\""+P+"\"")=="base\n" && File.ReadAllText(FileAt(P))=="base\n" &&
                File.ReadAllText(FileAt("scratch.txt"))=="untracked","shelve only selection");
            var back=repo.Restore(repo.Scan(),id);
            Put("scratch.txt","new bytes");
            Deny(()=>repo.Apply(back),"untracked bytes changed after preview");
            Put("scratch.txt","untracked");
            Put(P,"outside"); Deny(()=>repo.Apply(back),"restore changed target");
            var blocked=repo.Restore(repo.Scan(),id);
            Check(blocked.Blocked,"visible conflict"); Deny(()=>repo.Apply(blocked),"refuse conflict");
            Put(P,"base\n");
            var recovery=repo.Restore(repo.Scan(),id);
            Check(recovery.Items.Last().Path==P,"lock the second write");
            using (var hold=new FileStream(FileAt(P),FileMode.Open,FileAccess.Read,FileShare.Read))
                Deny(()=>repo.Apply(recovery),"second replace fails, first file rolled back");
            Check(!File.Exists(FileAt(".git/index.lock")),"release owned lock");
            repo.Apply(repo.Restore(repo.Scan(),id));
            Check(G("ls-files --stage")==idx && Raw(P).SequenceEqual(bytes) && Raw(B).SequenceEqual(bin) &&
                G("rev-parse refs/stash").Trim()==id && G("rev-parse HEAD")==head,"both layers exact and stash kept");
            repo.Apply(repo.Save(repo.Scan(),new[]{P,B},"同名 // draft"));
            Check(repo.Scan().Stack.Count==2 && G("rev-parse refs/stash").Trim()!=id,"duplicate names distinct");
            var old=repo.Restore(repo.Scan(),id);
            Put(U,"still different\n");
            Deny(()=>repo.Apply(old),"unselected change invalidates restore");
            Put(U,"other work\n");
            Put(".git/index.lock","busy"); Deny(()=>repo.Apply(old),"foreign index lock");
            File.Delete(FileAt(".git/index.lock"));
            repo.Apply(repo.Restore(repo.Scan(),id));
            Check(G("ls-files --stage")==idx && repo.Scan().Stack.Count==2,"retry older snapshot");
            G("mv other.md moved.md");
            Deny(()=>repo.Save(repo.Scan(),new[]{"moved.md"},"bad"),"rename refused"); G("mv moved.md other.md");
            G("update-index --add --cacheinfo 160000,"+head.Trim()+",sub");
            Deny(()=>repo.Scan(),"gitlink refused"); G("update-index --force-remove sub");
            var safe=repo.Save(repo.Scan(),new[]{P},"one");
            G("add other.md");
            Deny(()=>repo.Apply(safe),"external staging blocks save");
            var pending=repo.Save(repo.Scan(),new[]{P},"before ref edit");
            G("update-ref refs/stash "+id);
            Deny(()=>repo.Apply(pending),"external stash change blocks stale plan");
            G("stash push -qm aside");
            var top=G("rev-parse refs/stash");
            G("stash apply --index "+id);
            Check(G("show :\""+P+"\"")=="index\n" && Raw(P).SequenceEqual(bytes) &&
                Raw(B).SequenceEqual(bin) && G("rev-parse refs/stash")==top,
                "ordinary Git apply --index reads the snapshot");
            G("config filter.untrusted.clean absent-command");
            Deny(()=>repo.Scan(),"unsafe filter refused");
         } catch(Exception ex) {
            Console.Error.WriteLine(ex.GetType().Name + " "+ex.Message);
            if (ex is Guard) Console.Error.WriteLine(((Guard)ex).Detail);
            Console.Error.WriteLine(ex.StackTrace);
            Environment.ExitCode=1;
        } finally {
            foreach(var f in Directory.EnumerateFiles(root,"*",SearchOption.AllDirectories))
                File.SetAttributes(f,FileAttributes.Normal);
            Directory.Delete(root,true);
        }
    }
}
