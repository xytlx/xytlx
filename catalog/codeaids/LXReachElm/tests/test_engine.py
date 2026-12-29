import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

from engine import analyze


def snapshot(root):
    return {str(p): p.read_bytes() for p in root.rglob("*") if p.is_file()}


class Evidence(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        self.put("main.py", "from lib import do as go\nif __name__ == '__main__': go()\n")
        self.put("lib.py", "def do():\n    return 4\ndef old():\n    return 2\ndef tiny(): pass\n")

    def put(self, name, code):
        p = self.root / name
        p.parent.mkdir(exist_ok=True, parents=True)
        p.write_text(code, encoding="utf-8")
        return p

    def scan(self, roots=("main",), public=(), complete=True, cov=None):
        before = snapshot(self.root)
        result = analyze(self.root, roots, public, complete, cov)
        self.assertEqual(snapshot(self.root), before)
        self.result = result
        return {row["id"]: row for row in result["rows"]}

    def test_roots(self):
        rows = self.scan()
        self.assertEqual(rows["lib.do"]["path"], ["main", "lib.do"])
        self.assertEqual(rows["lib.do"]["refs"][0]["line"], 2)
        self.assertEqual(rows["lib.old"]["state"], "candidate")
        self.assertEqual(self.scan(complete=False)["lib.old"]["state"], "unknown")
        self.assertEqual(self.scan(public=["lib.old"])["lib.old"]["state"], "keep")
        self.assertEqual(self.scan(["lib.do"])["lib.old"]["state"], "candidate")
        self.assertEqual(self.scan(["missing"])["lib.old"]["state"], "unknown")

    def test_import_effect(self):
        self.put("start.py", "import main\n")
        self.put("boot.py", "import lib\nlib.old()\n")
        self.assertEqual(self.scan(["start"])["lib.do"]["state"], "candidate")
        self.assertEqual(self.scan(["boot"])["lib.old"]["state"], "keep")

    def test_coverage(self):
        def check(path, lines):
            cov = self.put("cov.json", json.dumps({"files": {path: {"executed_lines": lines}}}))
            return self.scan(cov=cov)
        rows = check("lib.py", [3, 5])
        self.assertEqual(rows["lib.old"]["coverage"], "definition")
        self.assertEqual(rows["lib.tiny"]["coverage"], "ambiguous")
        self.assertEqual(rows["lib.tiny"]["state"], "unknown")
        rows = check("lib.py", [4])
        self.assertEqual(rows["lib.old"]["state"], "keep")
        self.assertEqual(rows["lib.old"]["body"], [4])
        self.assertEqual(check("other/lib.py", [4])["lib.old"]["state"], "unknown")
        self.assertEqual(check("lib.py", [])["lib.do"]["state"], "keep")

    def test_dynamic(self):
        self.put("p.py", "import lib\n@register\ndef plug(): lib.old()\nclass A:\n    def go(self): pass")
        rows = self.scan()
        for id_ in ("p.plug", "p.A.go", "lib.old"):
            self.assertEqual(rows[id_]["state"], "unknown")

    def test_broken(self):
        self.put("bad.py", "def foo(")
        self.assertEqual(self.scan()["lib.old"]["state"], "unknown")
        self.assertEqual(self.result["issues"][0]["code"], "syntax")

    def test_all(self):
        self.put("api.py", "from lib import old as work\n__all__=['work']\n")
        self.assertEqual(self.scan()["lib.old"]["state"], "keep")

    def test_protocol(self):
        marker = self.root / "ran"
        self.put("rogue.py", f"open({str(marker)!r}, 'w').close()\nraise Exception()")
        calls = [("initialize", {"protocolVersion": "2025-11-25"}), ("tools/list", {}),
                 ("tools/call", {"name": "analyze", "arguments": {"entries": ["main"], "complete": True}}),
                 ("tools/call", {"name": "analyze", "arguments": {"root": ".."}})]
        data = "".join(json.dumps({"jsonrpc": "2.0", "id": i, "method": m, "params": p}) + "\n"
                       for i, (m, p) in enumerate(calls))
        out = subprocess.check_output([sys.executable, "-B", "bridge.py", "--mcp", str(self.root)],
                                      input=data.encode(), timeout=10)
        result = [json.loads(line)["result"] for line in out.splitlines()]
        self.assertEqual(result[2]["structuredContent"], analyze(self.root, ["main"], [], True))
        self.assertTrue(result[3]["isError"])
        self.assertFalse(marker.exists())

    def test_public_module(self):
        self.put("api.py", "from lib import old as render\ndef show(): pass\ndef _local(): pass")
        rows = self.scan(public=["api"])
        self.assertEqual(rows["lib.old"]["state"], "keep")
        self.assertEqual(rows["api.show"]["state"], "keep")
        self.assertEqual(rows["api._local"]["state"], "candidate")

    def test_repeated_refs(self):
        self.put("main.py", "from lib import do as a\na()\na()")
        self.assertEqual([r["line"] for r in self.scan()["lib.do"]["refs"]], [2, 3])

    def test_alias_reflection(self):
        self.put("driver.py", "from importlib import import_module as load\nload(name)")
        self.assertEqual(self.scan(["driver"])["lib.old"]["state"], "unknown")

    def test_annotated_api(self):
        self.put("api.py", "from lib import old\n__all__: list[str] = ['old']")
        self.assertEqual(self.scan()["lib.old"]["state"], "keep")

    def test_reexport_side_effect_and_cycle(self):
        self.put("pkg/__init__.py", "from .parts import draw as chart\n")
        self.put("pkg/parts.py", "from lib import old\ndef draw(): old()\n")
        self.put("lib.py", "from pkg import chart\ndef old(): chart()\n")
        self.put("main.py", "from pkg import chart as show\nshow()")
        self.assertEqual(self.scan()["lib.old"]["path"], ["main", "pkg.parts.draw", "lib.old"])

    def test_ambiguous_report(self):
        self.put("api.py", "def report(): return 3")
        cov = self.put("cov.json", '{"files":{"api.py":{"executed_lines":[59]}}}')
        self.assertEqual(self.scan(cov=cov)["api.report"]["state"], "unknown")

    def test_import_is_not_execution(self):
        self.put("main.py", "from lib import old")
        self.assertEqual(self.scan()["lib.old"]["state"], "candidate")



    def test_body_preserves_route(self):
        cov = self.put("cov.json", '{"files":{"lib.py":{"executed_lines":[1,2]}}}')
        row = self.scan(cov=cov)["lib.do"]
        self.assertEqual(row["path"], ["main", "lib.do"])
        self.assertEqual(row["coverage"], "body")

    def test_alias_module_and_dynamic_all(self):
        self.put("main.py", "import lib\nbackend = lib\nbackend.old()")
        self.assertNotEqual(self.scan()["lib.old"]["state"], "candidate")
        self.put("api.py", "from lib import do\n__all__ = []\n__all__.append('do')")
        self.assertEqual(self.scan()["lib.do"]["state"], "unknown")

    def test_src_and_project_unchanged(self):
        self.put("src/ui/view.py", "from .theme import render\ndef start(): render()\n")
        self.put("src/ui/theme.py", "def render(): pass\n")
        self.assertEqual(self.scan(["ui.view.start"])["ui.theme.render"]["state"], "keep")

    def test_main_top_level_class(self):
        self.put("main.py", "import lib\nclass Jobs:\n    @staticmethod\n    def tick(): lib.old()\n")
        self.assertEqual(self.scan()["lib.old"]["state"], "unknown")

    def test_multiple_roots_and_public(self):
        self.put("boot.py", "from lib import old\nold()")
        self.assertEqual(self.scan(["main", "boot"])["lib.old"]["path"], ["boot", "lib.old"])
        self.assertEqual(self.scan([])["lib.do"]["state"], "unknown")


