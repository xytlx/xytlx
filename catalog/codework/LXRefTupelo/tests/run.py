"""Integration tests. Only synthetic, isolated, local Git repositories."""
import hashlib
import os
from pathlib import Path
import shutil
import subprocess as sp
import sys
import tempfile
import time

ROOT = Path(__file__).resolve().parents[1]
GIT = shutil.which("git")
ENV = {k: v for k, v in os.environ.items() if not k.upper().startswith("GIT_")}
ENV.update(GIT_CONFIG_NOSYSTEM="1", GIT_CONFIG_GLOBAL="NUL", GIT_TERMINAL_PROMPT="0",
           GIT_AUTHOR_NAME="Avery Lin", GIT_AUTHOR_EMAIL="avery@example.invalid",
           GIT_COMMITTER_NAME="Avery Lin", GIT_COMMITTER_EMAIL="avery@example.invalid",
           GIT_AUTHOR_DATE="2026-03-18T14:25:00+00:00", GIT_COMMITTER_DATE="2026-03-18T14:25:00+00:00",
           GIT_ALLOW_PROTOCOL="file", LC_ALL="C")


def git(repo, *args, data=None, code=0):
    p = sp.run([GIT, "-c", "core.autocrlf=false", *args], cwd=repo, env=ENV,
               input=data, stdout=sp.PIPE, stderr=sp.PIPE, timeout=90)
    assert p.returncode == code, (args, p.stderr)
    return p.stdout.decode("utf-8").strip()


def init(d, extra=()):
    d.mkdir(parents=True)
    git(d, "init", "-q", "-b", "main", *extra)
    return d


def commit(repo, title, *paths):
    for name in paths:
        f = repo / name
        f.parent.mkdir(parents=True, exist_ok=True)
        f.write_text(title + "\n", encoding="utf-8")
    git(repo, "add", "-A")
    git(repo, "commit", "-qm", title, "--allow-empty")
    return git(repo, "rev-parse", "HEAD")


def sample(d):
    r = init(d)
    commit(r, "Create the field atlas", "docs/地图 说明.md", "atlas.ini")
    git(r, "tag", "-a", "v1.0", "-m", "Baseline")
    git(r, "branch", "release/1.1")
    commit(r, "Draw contours at high zoom", "layers/contour.cs")
    git(r, "branch", "labels")
    patch = commit(r, "Keep scale labels legible", "view/Scale.cs", "view/Legend.cs", "tests/Scale.cs")
    commit(r, "Remember the last viewport", "view/Map.cs", "atlas.ini")
    git(r, "switch", "-q", "labels")
    commit(r, "Shorten place names on narrow maps", "layers/Label.cs")
    commit(r, "Align station markers", "layers/Marker.cs")
    git(r, "switch", "-q", "main")
    git(r, "merge", "-q", "--no-ff", "labels", "-m", "Merge the label layout")
    commit(r, "Cache elevation tiles", "data/Tile.cs", "tests/Cache.cs")
    commit(r, "Index offline maps", "data/Index.cs")
    git(r, "switch", "-q", "release/1.1")
    commit(r, "Freeze the spring dataset", "data/Manifest.cs")
    commit(r, "Set the default region", "atlas.ini")
    git(r, "cherry-pick", patch)
    git(r, "commit", "--amend", "-qm", "Backport the scale fix")
    commit(r, "Validate map bundles", "tests/Bundle.cs", "data/Check.cs")
    commit(r, "Update field notes", "docs/地图 说明.md")
    commit(r, "Set the release version", "version.txt")
    git(r, "switch", "-q", "main")
    return r


def digest(d):
    return {str(p.relative_to(d)): hashlib.sha256(p.read_bytes()).hexdigest()
            for p in d.rglob("*") if p.is_file()}


def run(base):
    exe = base / "Probe.exe"
    csc = Path(os.environ["WINDIR"]) / "Microsoft.NET/Framework64/v4.0.30319/csc.exe"
    if len(sys.argv) == 3 and sys.argv[1] == "--exe":
        product = base / "LXRefTupelo.exe"
        shutil.copyfile(sys.argv[2], product)
        inputs = ["/r:" + str(product)]
    else:
        inputs = [ROOT / "src/Git.cs"]
    sp.run([csc, "/nologo", "/utf8output", "/codepage:65001", "/out:" + str(exe),
            ROOT / "tests/Probe.cs", *inputs], check=True)
    print("Git", git(base, "--version"), flush=True)

    def probe(repo, *args, error=None):
        before = digest(repo)
        p = sp.run([exe, repo, *args], cwd=base, encoding="utf-8", env=ENV,
                   stdout=sp.PIPE, stderr=sp.STDOUT, timeout=120)
        assert digest(repo) == before, "repository changed"
        if error:
            assert p.returncode == 2 and "error " + error in p.stdout, p.stdout
        else:
            assert p.returncode == 0, p.stdout
        return p.stdout.splitlines()

    def check(r, left, right, *opts, shallow=False):
        l, h = [git(r, "rev-parse", x.replace("tag: ", "refs/tags/") + "^{commit}") for x in (left, right)]
        diff = l + "..." + h
        rows = probe(r, left, right, *opts)
        assert "shallow " + str(shallow) in rows
        expected = git(r, "log", "--left-right", "--topo-order", "--format=%m%H", diff).splitlines()
        for side, mark, tip, other in (("L", "<", l, h), ("R", ">", h, l)):
            entries = [x.split() for x in rows if x.startswith(side + " ")]
            assert [e[1] for e in entries] == [x[1:] for x in expected if x[0] == mark], entries[:4]
            matches = {x[2:] for x in git(r, "cherry", other, tip).splitlines() if x.startswith("-")}
            assert {e[1] for e in entries if e[2] == "True"} == matches, (entries[:8], matches)
        common = sp.run([GIT, "merge-base", "--all", l, h], cwd=r, env=ENV, capture_output=True)
        assert common.returncode in (0, 1)
        assert {x.split()[1] for x in rows if x.startswith("B ")} == set(common.stdout.decode().splitlines())
        print("PASS", left, right, len(expected), "differences, bases, cherry, snapshot", flush=True)
        return rows

    probe(init(base / "empty"), error="empty")
    probe(base / "absent", error="repo")
    r = sample(base / "中文 路径")
    report = base / "review.txt"
    rows = check(r, "main", "release/1.1", "files", report)
    assert sum(" True " in x for x in rows) == 2
    assert any("地图 说明.md" in x for x in rows)
    assert any(x.startswith("L ") and "," in x for x in rows)
    assert "补丁" in report.read_text(encoding="utf-8-sig")
    probe(r, "main", "release/1.1", "save", report, error="save")
    probe(r, "main", "release/1.1", "save", r / "bad.txt", error="inside")
    before = digest(r)
    probe(r / ".git", "main", "release/1.1", "save", r / "bad.txt", error="inside")
    assert before == digest(r), "parent of .git changed"
    print("PASS blocked export through .git", flush=True)
    git(r, "switch", "-c", "two", "release/1.1")
    git(r, "cherry-pick", "main")
    pairs = base / "pairs.txt"
    paired = check(r, "main", "two", "save", pairs)
    assert sum(" True " in x for x in paired) == 4
    records = pairs.read_text(encoding="utf-8-sig").split("[ ] ")
    for left, right in (("main", "two"), ("main~4", "two~4")):
        left_id, right_id = (git(r, "rev-parse", x) for x in (left, right))
        assert any(left_id in record and "对应提交  " + right_id in record for record in records), "missing peer IDs"
    print("PASS two distinct patch pairs and counterpart IDs", flush=True)
    check(r, "main", "main")
    check(r, "main", "tag: v1.0")
    git(r, "switch", "--orphan", "other")
    commit(r, "Different root", "separate.txt")
    check(r, "main", "other", "files")
    git(r, "switch", "-c", "before", "v1.0")
    commit(r, "Carry over", "pick.txt")
    git(r, "branch", "old")
    git(r, "rebase", "main")
    check(r, "old", "before")
    git(r, "pack-refs", "--all")
    check(r, "main", "release/1.1")
    shallow = base / "shallow"
    git(base, "clone", "--no-local", "--no-single-branch", "--depth=2", r.as_uri(), str(shallow))
    git(shallow, "branch", "left", "origin/main")
    git(shallow, "branch", "right", "origin/release/1.1")
    check(shallow, "left", "right", shallow=True)

    # Two best common ancestors. Neither branch contains the opposite merge.
    cross = init(base / "cross")
    commit(cross, "Root", "start")
    git(cross, "branch", "second")
    commit(cross, "One", "one")
    git(cross, "branch", "first")
    git(cross, "switch", "second")
    commit(cross, "Two", "two")
    git(cross, "branch", "original")
    git(cross, "merge", "--no-ff", "first", "-m", "Into second")
    git(cross, "switch", "main")
    git(cross, "merge", "--no-ff", "original", "-m", "Into main")
    rows = check(cross, "main", "second")
    assert len([x for x in rows if x.startswith("B ")]) == 2
    print("PASS two merge bases", flush=True)

    # Harmless marker commands must never run.
    marker = base / "touched"
    script = 'echo fired > "' + marker.as_posix() + '"'
    for key in ("diff.external", "diff.trap.textconv", "core.pager", "core.fsmonitor"):
        git(r, "config", key, script)
    (r / ".git/info/attributes").write_text("* diff=trap\n")
    for hook in ("post-index-change", "reference-transaction", "post-checkout"):
        (r / ".git/hooks" / hook).write_text("#!/bin/sh\n" + script + "\n")
    (r / "dirty.txt").write_text("untouched")
    git(r, "config", "remote.origin.url", "invalid://local-test")
    git(r, "config", "remote.origin.promisor", "true")
    probe(r, "main", "release/1.1", "files")
    assert not marker.exists()
    print("PASS traps, dirty files and export safeguards", flush=True)

    # A missing local object must fail even if a promisor remote is configured.
    broken = init(base / "broken")
    tip = commit(broken, "Incomplete", "note")
    git(broken, "branch", "backup")
    git(broken, "config", "remote.origin.promisor", "true")
    git(broken, "config", "remote.origin.url", "invalid://local-test")
    (broken / ".git/objects" / tip[:2] / tip[2:]).rename(base / "withheld-object")
    probe(broken, "main", "backup", error="read")
    print("PASS missing object refused", flush=True)

    big = large(base / "large")
    start = time.monotonic()
    check(big, "main", "root")
    print("PASS 1024 commits in %.2fs including oracle and hashes" % (time.monotonic() - start))


def large(path):
    big = init(path)
    commit(big, "Start", "origin")
    git(big, "branch", "root")
    stream = b"".join(("commit refs/heads/main\ncommitter Lee <lee@example.invalid> 1711111111 +0000\n"
                       "data 4\nStep\n" + ("from refs/heads/root\n" if i == 0 else "") +
                       "M 100644 inline track\ndata 4\n%04d\n\n" % i).encode() for i in range(1024))
    git(big, "fast-import", "--quiet", data=stream)
    assert git(big, "rev-list", "--count", "root..main") == "1024"
    return big


if __name__ == "__main__":
    if len(sys.argv) == 3 and sys.argv[1] == "--sample":
        sample(Path(sys.argv[2]).resolve())
    elif len(sys.argv) == 3 and sys.argv[1] == "--large":
        large(Path(sys.argv[2]).resolve())
    else:
        with tempfile.TemporaryDirectory() as d:
            run(Path(d))