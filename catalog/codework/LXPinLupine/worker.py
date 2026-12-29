"""LXPinLupine's local, stateful resolver. Uses only the Python standard library."""
import base64
from collections import defaultdict, deque
from contextlib import contextmanager
import copy
import hashlib
import json
import os
from pathlib import Path
import re
import stat
import subprocess
import sys
import tempfile
import time
import tomllib
from urllib.parse import urlsplit
import uuid

FILES = ("pyproject.toml", "uv.lock")
INDEX = "https://pypi.org/simple"
NAME = r"[A-Za-z0-9](?:[-_.A-Za-z0-9]*[A-Za-z0-9])?"
DECL = re.compile(rf"(\s*({NAME})(?:\s*\[[\w.,\s-]+\])?)\s*([^;]*?)(\s*(?:;.*)?)$", re.S)
VERSION = r"[0-9a-zA-Z][\w.+!*-]*"
TERM = rf"(?:==|!=|~=|>=|<=|>|<)\s*{VERSION}"


class Problem(Exception):
    def __init__(self, code, detail="", suspects=None, attempts=0):
        super().__init__(code, detail)
        self.code, self.detail = code, detail
        self.suspects, self.attempts = suspects or [], attempts


def name_of(s):
    return re.sub("[-_.]+", "-", s.lower())


def digest(data):
    return hashlib.sha256(data).hexdigest()


def regular(path, limit):
    info = path.lstat()
    if (not stat.S_ISREG(info.st_mode) or info.st_nlink > 1
            or getattr(info, "st_file_attributes", 0) & 1024 or info.st_size > limit):
        raise Problem("unsafe", path.name)
    return path.read_bytes()


def snapshot(root):
    return tuple(regular(root / f, size << 20) for f, size in zip(FILES, (2, 32)))


def read_toml(data):
    try:
        return tomllib.loads(data.decode("utf-8-sig"))
    except (ValueError, RecursionError) as exc:
        raise Problem("invalid", str(exc)) from exc


def declarations(doc):
    project = doc["project"]
    tool = doc.get("tool", {}).get("uv", {})
    if ("dynamic" in project or not project.get("version") or not project.get("name")
            or set(tool) - {"dev-dependencies", "dependency-groups", "default-groups"}):
        raise Problem("source", "project.dynamic / tool.uv")
    groups = [("main", "", project.get("dependencies", []))]
    for kind, table in (("extra", project.get("optional-dependencies", {})),
                        ("group", doc.get("dependency-groups", {}))):
        groups.extend((kind, label, entries) for label, entries in table.items())
    groups.append(("dev", "dev", tool.get("dev-dependencies", [])))
    for kind, label, entries in groups:
        if not isinstance(entries, list):
            raise Problem("invalid")
        for offset, item in enumerate(entries):
            if kind == "group" and isinstance(item, dict) and set(item) == {"include-group"}:
                continue
            match = DECL.fullmatch(item) if isinstance(item, str) else None
            if not match or "@" in item or "\\" in item or "\n" in item:
                raise Problem("source", label or "dependencies")
            prefix, name, spec, suffix = match.groups()
            if spec and not re.fullmatch(rf"\(?\s*{TERM}(?:\s*,\s*{TERM})*\s*,?\)?", spec, re.ASCII):
                raise Problem("source", name)
            yield entries, offset, dict(name=name_of(name), label=prefix.strip(), group=label,
                                        kind=kind, spec=spec, marker=suffix.strip(" ;"))


def normalize(value):
    value = value.strip()
    if not value:
        return ""
    if re.fullmatch(VERSION, value, re.ASCII):
        value = "==" + value
    if len(value) > 150 or not re.fullmatch(rf"{TERM}(?:\s*,\s*{TERM})*", value, re.ASCII):
        raise Problem("target", value)
    return value


def rewrite(data, edits):
    """Accept a textual substitution only if its parsed location matches the intended edit."""
    text = data.decode("utf-8")
    doc = read_toml(data)
    for i, target in edits.items():
        wanted = copy.deepcopy(doc)
        entries, offset, item = list(declarations(wanted))[i]
        old = entries[offset]
        match = DECL.fullmatch(old)
        start, end = match.span(3)
        entries[offset] = old[:start] + target + old[end:]
        if entries[offset] == old:
            continue
        # Searching the plain prefix also handles escaped quotes inside a marker.
        prefix = old[:end]
        for n, hit in enumerate(re.finditer(r"""["']""" + re.escape(prefix), text)):
            if n > 256:
                raise Problem("syntax", item["name"])
            pos = hit.start() + 1
            candidate = text[:pos + start] + target + text[pos + end:]
            try:
                actual = read_toml(candidate.encode())
            except Problem:
                continue
            if actual == wanted:
                text, doc = candidate, actual
                break
        else:
            raise Problem("syntax", item["name"])
    return text.encode()


def public_file(url):
    parts = urlsplit(url)
    return (parts.scheme == "https" and parts.netloc in ("files.pythonhosted.org", "pypi.org")
            and not parts.query and not parts.fragment)


def check_sources(lock, root_name, wheels):
    if lock.get("version") != 1 or not lock.get("package") or "manifest" in lock:
        raise Problem("source", "uv.lock")
    for package in lock["package"]:
        source = package["source"]
        if (package["name"] == root_name and source in ({"editable": "."}, {"virtual": "."})):
            continue
        registry = source.get("registry", "")
        remote = registry.rstrip("/") == INDEX
        if set(source) != {"registry"} or (not remote and (
                not wheels or Path(registry) != wheels)):
            raise Problem("wheelSource" if Path(registry).is_absolute() else "source", package["name"])
        files = package.get("wheels", []) + ([package["sdist"]] if "sdist" in package else [])
        for file in files:
            if remote and "path" not in file and public_file(file.get("url", "")):
                continue
            path = Path(file.get("path", ""))
            if (remote or "url" in file or path.parent != wheels or path.suffix != ".whl"):
                raise Problem("source", package["name"])


def graph(lock):
    versions, edges = defaultdict(set), defaultdict(set)
    for p in lock["package"]:
        key = p["name"]
        versions[key].add(p.get("version", ""))
        lists = [("", p.get("dependencies", []))]
        for section in ("optional-dependencies", "dev-dependencies"):
            lists.extend((f"{section}/{g}", values) for g, values in p.get(section, {}).items())
        for label, deps in lists:
            for d in deps:
                edges[key].add((d["name"], label, d.get("marker", ""), d.get("version", "")))
    return versions, edges


def route(edges, roots, goal):
    q = deque([[x] for x in roots])
    seen = set(roots)
    while q:
        path = q.popleft()
        if path[-1] == goal:
            return path
        for name, *_ in sorted(edges.get(path[-1], ())):
            if name not in seen:
                seen.add(name)
                q.append(path + [name])
    return []


def compare(old, new, direct, project):
    before, left = graph(old)
    after, right = graph(new)
    rows = []
    for name in sorted(before.keys() | after.keys(), key=lambda x: (x not in direct, x)):
        if name == project:
            continue
        if name not in direct and before[name] == after[name] and left[name] == right[name]:
            continue
        edges = right if after[name] else left
        path = route(edges, direct, name) or route(edges, [project], name)
        def describe(edge):
            child, group, marker, ver = edge
            return " ".join(filter(None, (child, ver, group, marker)))
        rows.append(dict(name=name, before=", ".join(sorted(before[name])),
                         after=", ".join(sorted(after[name])), direct=name in direct,
                         path=path, added=sorted(map(describe, right[name] - left[name])),
                         removed=sorted(map(describe, left[name] - right[name]))))
    return rows


def atomic_file(path, data, guard=None):
    fd, name = tempfile.mkstemp(dir=path.parent, prefix=".lxpl-")
    try:
        with os.fdopen(fd, "wb") as f:
            f.write(data)
            f.flush()
            os.fsync(f.fileno())
        if guard is not None and snapshot(path.parent) != guard:
            raise Problem("changed")
        os.replace(name, path)
    finally:
        Path(name).unlink(missing_ok=True)


@contextmanager
def exclusive(folder):
    folder.mkdir(exist_ok=True, parents=True)
    with (folder / "guard").open("a+b") as f:
        try:
            if os.name == "nt":
                import msvcrt
                msvcrt.locking(f.fileno(), msvcrt.LK_NBLCK, 1)
            else:
                import fcntl
                fcntl.flock(f, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except OSError as exc:
            raise Problem("busy") from exc
        yield


class Session:
    timeout = 75

    def __init__(self, state, uv):
        self.state = Path(state)
        self.uv = str(uv)
        self.new = None

    def open(self, folder, wheels=None):
        self.new = None
        self.root = Path(folder).resolve(strict=True)
        self.wheels = Path(wheels).resolve(strict=True) if wheels else None
        if self.wheels and not self.wheels.is_dir():
            raise Problem("wheelSource")
        self.store = self.state / digest(os.path.normcase(str(self.root)).encode())
        self.old = snapshot(self.root)
        recovery = self.recovery()
        self.seen = self.old
        self.items = []
        try:
            if (self.root / "uv.toml").exists():
                raise Problem("source", "uv.toml")
            doc = read_toml(self.old[0])
            self.items = [it for _, _, it in declarations(doc)]
            self.name = name_of(doc["project"]["name"])
            self.lock = read_toml(self.old[1])
            check_sources(self.lock, self.name, self.wheels)
            versions, _ = graph(self.lock)
            for it in self.items:
                it["locked"] = ", ".join(sorted(versions.get(it["name"], ())))
        except (Problem, KeyError, AttributeError, TypeError, ValueError):
            self.items = []
            if not recovery:
                raise
        return dict(code="ready" if self.items else "empty", recovery=recovery, items=self.items,
                    project=self.root.name, store=str(self.store))

    def unchanged(self):
        if snapshot(self.root) != self.old or (self.root / "uv.toml").exists():
            raise Problem("changed")

    def run(self, pair, packages, online=False, check=False):
        with tempfile.TemporaryDirectory(prefix="lxpl-") as tmp:
            work = Path(tmp)
            for key, data in zip(FILES, pair):
                (work / key).write_bytes(data)
            cmd = [self.uv, "lock", "--no-build", "--no-config", "--no-sources",
                   "--no-python-downloads", "--color", "never", "--no-progress",
                   "--keyring-provider", "disabled", "--python", sys.executable]
            if check:
                cmd.append("--check")
            if not online:
                cmd.append("--offline")
            if self.wheels:
                cmd.extend(["--no-index", "--find-links", str(self.wheels)])
            else:
                cmd.extend(["--default-index", INDEX])
            for package in sorted(set(packages)):
                cmd.extend(["--upgrade-package", package])
            env = {k: v for k, v in os.environ.items()
                   if not k.startswith(("UV_", "PIP_", "PYTHON", "CONDA_", "VIRTUAL_ENV"))
                   or k == "UV_CACHE_DIR"}
            env.update(UV_PYTHON_DOWNLOADS="never", UV_NO_BUILD="1", UV_HTTP_RETRIES="1")
            try:
                left = self.deadline - time.monotonic()
                if left <= 0:
                    raise Problem("timeout")
                result = subprocess.run(cmd, cwd=work, env=env, capture_output=True, timeout=left,
                                        creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
            except subprocess.TimeoutExpired as exc:
                raise Problem("timeout") from exc
            except FileNotFoundError as exc:
                raise Problem("uv") from exc
            if result.returncode:
                log = result.stderr.decode("utf-8", "replace").strip()[:16000]
                log = re.sub(r"(?m)^Using .* interpreter at: .*\n?", "", log).strip()
                log = log.replace(str(work), "<preview>").replace(work.as_posix(), "<preview>")
                if self.wheels:
                    log = log.replace(str(self.wheels), "<wheels>").replace(self.wheels.as_posix(), "<wheels>")
                if check:
                    raise Problem("check", log)
                code = "solver"
                if not self.wheels and not online and re.search("cache|offline|network", log, re.I):
                    error = Problem("cache", log)
                    error.missing = sorted(set(re.findall(
                        rf"\b({NAME}) was not found in the cache", log, re.I)))
                    raise error
                elif "No solution" in log or "unsatisfiable" in log or "incompatible" in log:
                    code = "conflict"
                raise Problem(code, log)
            fresh = snapshot(work)
            if fresh[0] != pair[0] or (check and fresh != pair):
                raise Problem("check")
            check_sources(read_toml(fresh[1]), self.name, self.wheels)
            return fresh

    def solve(self, edits, online):
        names = [self.items[k]["name"] for k in edits]
        trial = self.run((rewrite(self.old[0], edits), self.old[1]), names, online)
        if "" in edits.values():
            versions, _ = graph(read_toml(trial[1]))
            pins = edits.copy()
            for k, target in edits.items():
                if not target:
                    name = self.items[k]["name"]
                    if len(versions[name]) != 1:
                        raise Problem("ambiguous", name)
                    pins[k] = "==" + next(iter(versions[name]))
            trial = self.run((rewrite(self.old[0], pins), trial[1]), [], online)
        return trial

    def preview(self, changes, online=False):
        self.new = None
        if online and self.wheels:
            raise Problem("source")
        self.unchanged()
        if not changes or len(changes) > 64 or any(int(i) not in range(len(self.items)) for i in changes):
            raise Problem("selection")
        self.deadline = time.monotonic() + self.timeout
        edits = {int(i): normalize(value) for i, value in changes.items()}
        try:
            trial = self.solve(edits, online)
        except Problem as failure:
            if failure.code == "conflict":
                subset = dict(edits)
                failure.full = failure.detail
                for key in edits:
                    if failure.attempts >= 6 or len(subset) == 1:
                        break
                    probe = {i: v for i, v in subset.items() if i != key}
                    failure.attempts += 1
                    try:
                        self.solve(probe, online)
                    except Problem as other:
                        if other.code == "conflict":
                            subset = probe
                            failure.detail = other.detail
                        elif other.code == "timeout":
                            break
                failure.indices = list(subset)
                failure.suspects = [self.items[i]["name"] for i in subset]
            raise
        self.run(trial, [], check=True)
        self.unchanged()
        if trial == self.old:
            raise Problem("same")
        names = [self.items[i]["name"] for i in edits]
        rows = compare(self.lock, read_toml(trial[1]), names, self.name)
        fields = [item for _, _, item in declarations(read_toml(trial[0]))]
        for row in rows:
            row["edits"] = [self.items[i]["spec"] + " → " + fields[i]["spec"]
                            for i in edits if self.items[i]["name"] == row["name"]]
        self.new = trial
        return dict(code="verified", rows=rows)

    def record(self):
        pointer = self.store / "current.json"
        if not pointer.exists():
            return None
        try:
            data = json.loads(regular(pointer, 4096))
            if not re.fullmatch("[a-f0-9]{32}", data["id"]):
                raise Problem("damaged")
            backup = self.store / data["id"]
            original, proposed = snapshot(backup / "original"), snapshot(backup / "proposed")
            if [digest(b) for b in original + proposed] != data["hashes"]:
                raise Problem("damaged")
            return data, original, proposed
        except (OSError, KeyError, ValueError, TypeError) as exc:
            raise Problem("damaged") from exc

    def recovery(self):
        record = self.record()
        if not record:
            return ""
        info, original, proposed = record
        now = snapshot(self.root)
        if now == original:
            return ""
        if now == proposed:
            return "applied"
        if info["phase"] in ("writing", "restoring") and all(
                n in (a, b) for n, a, b in zip(now, original, proposed)):
            return "pending"
        return "edited"

    def phase(self, info, phase):
        info["phase"] = phase
        atomic_file(self.store / "current.json", json.dumps(info).encode())

    def replace(self, expected, target):
        current = list(expected)
        for i, file in enumerate(FILES):
            if current[i] != target[i]:
                if snapshot(self.root) != tuple(current):
                    raise Problem("changed")
                atomic_file(self.root / file, target[i], tuple(current))
                current[i] = target[i]
        if snapshot(self.root) != target:
            raise Problem("changed")

    def apply(self, confirmed):
        if not confirmed:
            raise Problem("denied")
        if not self.new:
            raise Problem("unverified")
        with exclusive(self.store):
            self.unchanged()
            if self.recovery() == "pending":
                raise Problem("pending")
            info = dict(id=uuid.uuid4().hex, hashes=[digest(b) for b in self.old + self.new])
            for label, pair in (("original", self.old), ("proposed", self.new)):
                destination = self.store / info["id"] / label
                destination.mkdir(parents=True)
                for f, data in zip(FILES, pair):
                    atomic_file(destination / f, data)
            self.phase(info, "writing")
            self.record()
            self.replace(self.old, self.new)
            self.phase(info, "applied")
            self.seen = self.new
            return dict(code="applied", recovery="applied")

    def restore(self, confirmed):
        if not confirmed:
            raise Problem("denied")
        with exclusive(self.store):
            if self.recovery() not in ("pending", "applied"):
                raise Problem("changed")
            info, original, proposed = self.record()
            now = snapshot(self.root)
            if now != self.seen or any(n not in (a, b) for n, a, b in zip(now, original, proposed)):
                raise Problem("changed")
            self.phase(info, "restoring")
            self.replace(now, original)
            self.phase(info, "restored")
            self.new = None
            return dict(code="restored", recovery="")

    def export(self, folder, confirmed, original=False):
        if not confirmed:
            raise Problem("denied")
        pair = self.record()[1] if original else self.new
        if not pair:
            raise Problem("unverified")
        if not original:
            self.unchanged()
        out = Path(folder).resolve(strict=True)
        if any(out.iterdir()):
            raise Problem("occupied")
        created = []
        try:
            for f, data in zip(FILES, pair):
                path = out / f
                with path.open("xb") as handle:
                    created.append((path, data))
                    handle.write(data)
                    handle.flush()
                    os.fsync(handle.fileno())
            if snapshot(out) != pair:
                raise Problem("changed")
        except Exception:
            for path, data in created:
                if path.exists() and path.read_bytes() == data:
                    path.unlink()
            raise
        return dict(code="exported")


def serve():
    session = None
    for line in sys.stdin.buffer:
        try:
            req = json.loads(line)
            action = req["action"]
            if action == "open":
                session = Session(req["state"], req["uv"])
                reply = session.open(req["folder"], req.get("wheels"))
            elif action == "preview":
                reply = session.preview(req["changes"], req.get("online", False))
            elif action == "export":
                reply = session.export(req["folder"], req["confirmed"], req["original"])
            elif action in ("apply", "restore"):
                reply = getattr(session, action)(req["confirmed"])
            else:
                raise Problem("invalid")
        except Problem as exc:
            reply = dict(error=True, **vars(exc))
        except OSError as exc:
            reply = dict(error=True, code="io", detail=str(exc))
        except Exception as exc:
            reply = dict(error=True, code="invalid", detail=str(exc))
        print(json.dumps(reply, ensure_ascii=True), flush=True)


if __name__ == "__main__":
    serve()
