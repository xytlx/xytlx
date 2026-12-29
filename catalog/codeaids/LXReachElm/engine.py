"""Read-only analysis of function references. No project imports or evaluation."""
import ast
import json
import os
import stat
from collections import defaultdict, deque
from pathlib import Path

FUNCTION = (ast.FunctionDef, ast.AsyncFunctionDef)
SKIP = {".git", ".svn", ".hg", "__pycache__", ".venv", "venv", ".tox",
        ".mypy_cache", ".pytest_cache", "node_modules", ".nox", ".ruff_cache"}
DYNAMIC = {"getattr", "setattr", "globals", "locals", "vars", "eval", "exec",
           "__import__", "import_module", "load_module", "entry_points", "__dict__",
           "getmembers", "__getattribute__", "resolve_name", "run_module"}


def local_path(path):
    raw = os.fspath(path)
    if raw.startswith(("//", "\\\\")) or (os.name == "nt" and ":" in raw[2:]):
        raise ValueError("local")
    p = Path(raw).absolute()
    return p


def link(p):
    s = p.lstat()
    return stat.S_ISLNK(s.st_mode) or getattr(s, "st_file_attributes", 0) & 1024


def read(p, limit):
    if link(p) or not stat.S_ISREG(p.stat().st_mode):
        raise ValueError("file")
    with p.open("rb") as stream:
        data = stream.read(limit + 1)
    if len(data) > limit:
        raise ValueError("size")
    return data


def main_guard(node):
    expr = node.test
    if isinstance(expr, ast.Compare) and len(expr.ops) == 1 and isinstance(expr.ops[0], ast.Eq):
        return (isinstance(expr.left, ast.Name) and expr.left.id == "__name__"
                and isinstance(expr.comparators[0], ast.Constant)
                and expr.comparators[0].value == "__main__")
    return False


def qualified(node):
    parts = []
    while isinstance(node, ast.Attribute):
        parts.append(node.attr)
        node = node.value
    if isinstance(node, ast.Name):
        return ".".join([node.id] + parts[::-1])


def body_lines(fn):
    # Omit headers, docstrings and nested declarations. Same-line suites are ambiguous.
    lines = set()
    work = list(fn.body)
    if work and isinstance(work[0], ast.Expr) and isinstance(work[0].value, ast.Constant):
        work.pop(0)
    while work:
        stmt = work.pop()
        if isinstance(stmt, FUNCTION + (ast.ClassDef, ast.Lambda)):
            continue
        if isinstance(stmt, ast.stmt) and stmt.lineno > fn.lineno:
            lines.add(stmt.lineno)
        work.extend(ast.iter_child_nodes(stmt))
    return lines


class Graph:
    def __init__(self, root):
        self.root = local_path(root)
        if not self.root.is_dir() or link(self.root):
            raise ValueError("root")
        self.modules = {}
        self.lengths = {}
        self.sites = defaultdict(set)
        self.files = {}
        self.packages = set()
        self.functions = {}
        self.owner = {}
        self.bindings = defaultdict(dict)
        self.uses = []
        self.graph = defaultdict(dict)
        self.risk = {}
        self.exports = []
        self.scripts = set()
        self.issues = []
        self.hits = {}
        self.names = defaultdict(list)

    def issue(self, code, file="", line=0):
        if len(self.issues) < 100:
            self.issues.append(dict(code=code, file=file, line=line))

    def load(self):
        pending = [self.root]
        seen = total = 0
        while pending:
            folder = pending.pop()
            try:
                children = sorted(folder.iterdir())
            except OSError:
                self.issue("unreadable", folder.relative_to(self.root).as_posix())
                continue
            for p in children:
                seen += 1
                if seen > 100000 or len(self.files) >= 4000 or total > 24000000:
                    self.issue("limit")
                    return
                rel = p.relative_to(self.root)
                file = rel.as_posix()
                if p.name in SKIP:
                    continue
                try:
                    if link(p):
                        self.issue("link", file)
                        continue
                    if p.is_dir():
                        pending.append(p)
                        continue
                    if p.suffix.lower() != ".py":
                        continue
                    data = read(p, 2000000)
                    total += len(data)
                    # Decode explicitly. Never load a codec specified by the project.
                    tree = ast.parse(data.decode("utf-8-sig"), filename="<source>")
                except SyntaxError as exc:
                    self.issue("syntax", file, exc.lineno or 0)
                    continue
                except (OSError, ValueError, RecursionError, OverflowError):
                    self.issue("unreadable", file)
                    continue
                parts = list(rel.with_suffix("").parts)
                if parts[0] == "src" and len(parts) > 1:
                    parts.pop(0)
                package = parts[-1] == "__init__"
                if package and len(parts) > 1:
                    parts.pop()
                mod = ".".join(parts)
                if mod in self.modules:
                    self.issue("ambiguous", file)
                    continue
                self.files[mod] = file
                self.lengths[file] = len(data.splitlines())
                self.modules[mod] = tree
                self.owner[mod] = mod
                if package:
                    self.packages.add(mod)
                if parts[-1] == "__main__" or any(isinstance(n, ast.If) and main_guard(n)
                                                   for n in tree.body):
                    self.scripts.add(mod)

    def edge(self, source, dest, line):
        self.graph[source].setdefault(dest, line)
        if dest in self.functions:
            self.sites[source, dest].add(line)

    def initialize(self, source, mod, line):
        while mod:
            if mod in self.modules and source != mod:
                self.edge(source, mod, line)
            mod = mod.rpartition(".")[0]

    def resolve(self, name):
        visited = set()
        while name not in self.owner and name not in visited and len(visited) < 60:
            visited.add(name)
            parts = name.split(".")
            for n in range(len(parts) - 1, 0, -1):
                mod = ".".join(parts[:n])
                if mod in self.modules:
                    alias = self.bindings[mod].get(parts[n])
                    if alias:
                        name = ".".join([alias] + parts[n + 1:])
                    else:
                        return None
                    break
            else:
                return None
        return name if name in self.owner else None

    def connect(self, entries):
        for mod, tree in self.modules.items():
            self.initialize(mod, mod, 1)
            Visitor(self, mod, mod in entries).visit(tree)
        if len(self.functions) > 12000 or len(self.uses) > 250000:
            raise ValueError("limit")
        for scope, mod, text, line in self.uses:
            first, *tail = text.split(".")
            match = self.bindings[scope].get(first) or self.bindings[mod].get(first)
            name = ".".join([match or mod + "." + first] + tail)
            target = self.resolve(name)
            if not tail and match and match.split(".")[-1] in DYNAMIC:
                self.issue("dynamic", self.files[mod], line)
            if target in self.functions:
                self.edge(scope, target, line)
            elif tail and tail[-1] in self.names:
                for symbol in self.names[tail[-1]]:
                    self.risk.setdefault(symbol, "dispatch")

    def coverage(self, report):
        if not report:
            return
        try:
            data = json.loads(read(local_path(report), 32000000).decode("utf-8-sig"))
            items = data["files"]
            if not isinstance(items, dict) or not items:
                raise ValueError()
            valid = {os.path.normcase(f): f for f in self.files.values()}
            for path, record in items.items():
                p = Path(path.replace("\\", "/"))
                if p.is_absolute():
                    p = p.relative_to(self.root)
                file = valid.get(os.path.normcase(p.as_posix()))
                if not file or file in self.hits:
                    self.issue("mismatch")
                    continue
                lines = record["executed_lines"]
                if not isinstance(lines, list) or any(type(x) is not int or not 1 <= x <= self.lengths[file] for x in lines):
                    raise ValueError()
                self.hits[file] = set(lines)
        except (OSError, ValueError, AttributeError, KeyError, TypeError, RecursionError):
            self.hits.clear()
            self.issue("mismatch")

    def walk(self, roots):
        parent = dict.fromkeys(roots)
        todo = deque(parent)
        while todo:
            item = todo.popleft()
            for dest in self.graph[item]:
                if dest not in parent:
                    parent[dest] = item
                    todo.append(dest)
        return parent

    def report(self, entries, public, complete):
        roots = {}
        for reason, values in (("entry", entries), ("public", public), ("export", self.exports)):
            for name in values:
                key = self.resolve(name)
                if key:
                    roots.setdefault(key, reason)
                    if reason == "public" and key in self.modules:
                        # Explicitly public modules expose non-private definitions and imports.
                        for symbol in self.functions:
                            if self.owner[symbol] == key and not symbol[len(key)+1:].startswith("_"):
                                roots.setdefault(symbol, "public")
                        for alias, name in self.bindings[key].items():
                            target = self.resolve(name)
                            if not alias.startswith("_") and target in self.functions:
                                roots.setdefault(target, "public")
                elif reason != "export":
                    self.issue("invalid_root", name)
        incoming = defaultdict(list)
        for source, edges in self.graph.items():
            for dest, line in edges.items():
                if dest in self.functions:
                    for site in sorted(self.sites[source, dest]):
                        incoming[dest].append(dict(source=source, line=site, file=self.files[self.owner[source]]))
        static = self.walk(roots)
        rows = []
        for id_, fn in sorted(self.functions.items()):
            mod = self.owner[id_]
            file = self.files[mod]
            hits = self.hits.get(file, set())
            body = sorted(body_lines(fn) & hits)
            coverage = "absent" if file not in self.hits else "miss"
            if body:
                coverage = "body"
                if id_ not in static:
                    roots.setdefault(id_, "body")
            elif fn.lineno in hits:
                coverage = "definition"
                if fn.body[0].lineno == fn.lineno:
                    coverage = "ambiguous"
                    self.risk.setdefault(id_, "single")
            peers = self.names[fn.name]
            refs = incoming[id_]
            rows.append(dict(id=id_, file=file, line=fn.lineno, coverage=coverage, body=body[:50],
                             refs=refs[:100], refCount=len(refs),
                             peers=[x for x in peers[:21] if x != id_][:20],
                             links=[x for x in self.graph[id_] if x in self.functions][:50]))
        reached = self.walk(roots)
        reached.update(static)  # Preserve the original static predecessor when both exist.
        uncertain = self.walk(self.risk)
        for row in rows:
            key = row["id"]
            path = []
            step = key if key in reached else None
            while step and len(path) < 128:
                path.append(step)
                step = reached[step]
            row["path"] = path[::-1]
            row["truncated"] = bool(step)
            row["static"] = key in static
            if key in reached:
                state = "keep"
                reason = roots.get(key, "reference" if key in static else "observed_ref")
            elif key in uncertain:
                state, reason = "unknown", self.risk.get(key, "indirect")
            elif self.issues:
                state, reason = "unknown", self.issues[0]["code"]
            elif not complete or not entries and not public:
                state, reason = "unknown", "incomplete"
            else:
                state, reason = "candidate", "unreached"
            row.update(state=state, reason=reason)
        return dict(modules=sorted(self.modules), entries=list(entries), public=list(public),
                    complete=complete, issues=self.issues, rows=rows)


class Visitor(ast.NodeVisitor):
    def __init__(self, graph, mod, script):
        self.g = graph
        self.scope = self.mod = mod
        self.cls = ""
        self.script = script
        self.file = graph.files[mod]

    def bind(self, name, target):
        mapping = self.g.bindings[self.scope]
        if name in mapping and mapping[name] != target:
            self.g.issue("ambiguous", self.file)
        mapping[name] = target

    def visit_Import(self, node):
        for alias in node.names:
            first = alias.name.split(".")[0]
            self.bind(alias.asname or first, alias.name if alias.asname else first)
            self.g.initialize(self.scope, alias.name, node.lineno)

    def visit_ImportFrom(self, node):
        base = node.module or ""
        if node.level:
            parts = self.mod.split(".")
            up = node.level - int(self.mod in self.g.packages)
            if up:
                parts = parts[:-up]
            base = ".".join(parts + ([base] if base else []))
        self.g.initialize(self.scope, base, node.lineno)
        for alias in node.names:
            if alias.name == "*":
                self.g.issue("wildcard", self.file, node.lineno)
                continue
            full = (base + "." if base else "") + alias.name
            self.bind(alias.asname or alias.name, full)
            self.g.initialize(self.scope, full, node.lineno)

    def visit_If(self, node):
        if self.scope == self.mod and main_guard(node):
            for stmt in node.body if self.script else node.orelse:
                self.visit(stmt)
        else:
            self.generic_visit(node)

    def visit_ClassDef(self, node):
        prev = self.cls
        self.cls += node.name + "."
        self.generic_visit(node)
        self.cls = prev

    def visit_FunctionDef(self, node):
        for expr in [*node.decorator_list, *node.args.defaults, *node.args.kw_defaults]:
            if expr:
                self.visit(expr)
        if self.scope != self.mod:
            for stmt in node.body:
                self.visit(stmt)
            return
        key = self.mod + "." + self.cls + node.name
        if key in self.g.owner:
            self.g.issue("ambiguous", self.file, node.lineno)
        self.g.functions[key] = node
        self.g.names[node.name].append(key)
        self.g.owner[key] = self.mod
        if self.cls:
            self.g.risk[key] = "dispatch"
        elif node.decorator_list:
            self.g.risk[key] = "decorator"
        elif node.name.startswith("test_") or node.name in ("__getattr__", "__dir__"):
            self.g.risk[key] = "implicit"
        self.scope = key
        self.g.initialize(key, self.mod, node.lineno)
        for stmt in node.body:
            self.visit(stmt)
        self.scope = self.mod

    visit_AsyncFunctionDef = visit_FunctionDef

    def visit_AnnAssign(self, node):
        self.assignment(node, [node.target])

    def visit_Assign(self, node):
        self.assignment(node, node.targets)

    def visit_AugAssign(self, node):
        self.assignment(node, [node.target])

    def assignment(self, node, targets):
        if self.scope == self.mod and any(qualified(t) == "__all__" for t in targets):
            if isinstance(node.value, (ast.List, ast.Tuple, ast.Set)) and all(
                    isinstance(x, ast.Constant) and isinstance(x.value, str) for x in node.value.elts):
                self.g.exports.extend(self.mod + "." + x.value for x in node.value.elts)
            else:
                self.g.issue("dynamic", self.file, node.lineno)
        self.generic_visit(node)

    def visit_Name(self, node):
        if isinstance(node.ctx, ast.Load):
            self.g.uses.append((self.scope, self.mod, node.id, node.lineno))

    def visit_Attribute(self, node):
        text = qualified(node)
        if node.attr == "__dict__":
            self.g.issue("dynamic", self.file, node.lineno)
        if text and isinstance(node.ctx, ast.Load):
            self.g.uses.append((self.scope, self.mod, text, node.lineno))
        self.generic_visit(node)

    def visit_Call(self, node):
        name = qualified(node.func) or ""
        if name.split(".")[-1] in DYNAMIC or name.startswith("__all__."):
            self.g.issue("dynamic", self.file, node.lineno)
        self.generic_visit(node)


def analyze(root, entries=None, public=(), complete=False, coverage=None):
    graph = Graph(root)
    graph.load()
    if entries is None:
        entries = sorted(graph.scripts)
        if not entries and "main" in graph.modules:
            entries = ["main"]
    graph.connect(entries)
    graph.coverage(coverage)
    return graph.report(entries, public, complete)
