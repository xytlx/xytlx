import importlib
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch

from fixtures import FILES, catalog, config, lock


def pair(p):
    return tuple((p / f).read_bytes() for f in FILES)


class Cases(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.temp = tempfile.TemporaryDirectory()
        cls.base = Path(cls.temp.name)
        isolated = patch.dict(os.environ, UV_CACHE_DIR=str(cls.base / "uv-cache"))
        isolated.start()
        cls.addClassCleanup(isolated.stop)
        cls.wh = cls.base / "wheels"
        catalog(cls.wh)
        cls.uv = shutil.which("uv")
        if not cls.uv:
            raise RuntimeError("Install uv on PATH before running tests")

    @classmethod
    def tearDownClass(cls):
        cls.temp.cleanup()

    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory(dir=self.base)
        self.addCleanup(self.tmp.cleanup)
        self.root = Path(self.tmp.name)
        self.p = self.root / "海岸 project"
        self.p.mkdir()
        self.state = self.root / "state"
        self.w = importlib.import_module("worker")
        self.app = self.w.Session(self.state, self.uv)

    def seed(self, deps=("coast==1.0.0",), more=""):
        (self.p / FILES[0]).write_bytes(config(deps, more))
        lock(self.p, self.wh)
        self.old = pair(self.p)

    def load(self):
        return self.app.open(self.p, self.wh)

    def run_ok(self, changes):
        result = self.app.preview(changes)
        self.assertEqual(result["code"], "verified", result)
        self.assertEqual(pair(self.p), self.old)
        out = self.root / "out"
        out.mkdir()
        self.app.export(out, True)
        self.assertEqual(pair(out), self.app.new)
        clean = self.root / "check"
        shutil.copytree(out, clean)
        lock(clean, self.wh, True)
        self.assertIn(b"# keep this note\r\n", pair(clean)[0])
        return result

    def fails(self, code, fn, *args):
        saved = pair(self.p)
        with self.assertRaises(self.w.Problem) as cm:
            fn(*args)
        self.assertEqual(cm.exception.code, code, str(cm.exception))
        self.assertEqual(saved, pair(self.p))
        return cm.exception

    def test_01_auto_chain(self):
        self.seed()
        self.load()
        found = {r["name"]: r for r in self.run_ok({0: ""})["rows"]}
        self.assertTrue(found["coast"]["direct"])
        self.assertFalse(found["tide"]["direct"])
        self.assertEqual(found["tide"]["after"], "2.1.0")
        self.assertEqual(found["tide"]["path"], ["coast", "prism", "tide"])
        self.assertEqual(found["lost-foam"]["after"], "")
        self.assertEqual(found["kelp"]["before"], "")
        self.assertEqual(self.app.new[0], self.old[0].replace(b"1.0.0", b"2.1.0"))

    def test_02_range(self):
        self.seed(["radial>=1,<2"])
        self.load()
        self.run_ok({0: ">=2,<3"})

    def test_03_marker(self):
        self.seed(["islet==1.0.0; python_version >= '3.11'"])
        self.assertIn("python_version", self.load()["items"][0]["marker"])
        self.run_ok({0: "2.0.0"})
        self.assertEqual(self.app.new[0], self.old[0].replace(b"1.0.0", b"2.0.0"))

    def test_04_optional(self):
        self.seed(["islet==1.0.0"], "[project.optional-dependencies]\nplots=['tide==1.0.0']")
        self.assertEqual(self.load()["items"][1]["group"], "plots")
        self.run_ok({1: "==2.0.0"})

    def test_05_group(self):
        self.seed(["islet==1.0.0"], '[dependency-groups]\ndev=["tide==1.0.0"]\nci=[{include-group="dev"}]')
        self.assertEqual(self.load()["items"][1]["group"], "dev")
        self.run_ok({1: "2"})

    def test_06_same_literal(self):
        self.seed(["islet>=1"], "[project.optional-dependencies]\na=['islet>=1']")
        self.load()
        self.run_ok({1: "2.1.0"})
        self.assertIn(b'"islet>=1"', self.app.new[0])

    def test_07_extras(self):
        self.seed(["tide[fast]==1.0.0"])
        self.load()
        self.run_ok({0: "2.0.0"})
        self.assertIn(b"tide[fast]==2.0.0", self.app.new[0])

    def test_08_many(self):
        self.seed(["coast==1.0.0", "scribe==1.0.0", "wavelet==1.0.0"])
        self.load()
        self.run_ok({0: "2", 1: "2", 2: "2"})

    def test_09_bounded_conflict(self):
        self.seed(["delta==1", "ocean==1", "islet==1"])
        self.load()
        exc = self.fails("conflict", self.app.preview, {0: "2", 1: "2", 2: "2"})
        self.assertIn("spectra", exc.detail)
        self.assertEqual(exc.suspects, ["delta", "ocean"])
        self.assertLessEqual(exc.attempts, 6)

    def test_10_existing_ceiling(self):
        self.seed(["coast==1", "bay==1"])
        self.load()
        self.assertIn("bay", self.fails("conflict", self.app.preview, {0: "2"}).detail)

    def test_11_missing_release(self):
        self.seed()
        self.load()
        self.assertIn("coast", self.fails("conflict", self.app.preview, {0: "999"}).detail)

    def test_12_cache_miss(self):
        self.seed()
        path = self.p / FILES[1]
        path.write_text("""version = 1
requires-python = ">=3.11"
[[package]]
name = "shoreline"
version = "0.3.0"
source = { virtual = "." }
""")
        normal_cache = os.environ["UV_CACHE_DIR"]
        with patch.dict(os.environ, UV_CACHE_DIR=str(self.root / "empty")):
            self.app.open(self.p)
            exc = self.fails("cache", self.app.preview, {0: "2"})
        self.assertEqual(os.environ["UV_CACHE_DIR"], normal_cache)
        self.assertIn("coast", exc.detail)
        self.assertEqual(exc.missing, ["coast"])

    def reject(self, more="", req="coast==1"):
        self.seed()
        (self.p / FILES[0]).write_bytes(config([req], more))
        self.fails("source", self.load)

    def test_13_git(self):
        self.reject(req="coast @ git+https://example.invalid/repo")

    def test_14_path(self):
        self.reject('[tool.uv.sources]\ncoast={path="../other"}')

    def test_15_workspace(self):
        self.reject('[tool.uv.workspace]\nmembers=["a"]')

    def test_16_private(self):
        self.reject('[[tool.uv.index]]\nurl="https://example.invalid/simple"')

    def test_17_dynamic(self):
        self.seed()
        f = self.p / FILES[0]
        f.write_bytes(f.read_bytes().replace(b'version = "0.3.0"', b'dynamic=["version"]'))
        self.fails("source", self.load)

    def test_18_reject_apply_export(self):
        self.seed()
        self.load()
        self.run_ok({0: "2"})
        self.fails("denied", self.app.apply, False)
        self.fails("denied", self.app.export, self.p, False)
        self.fails("occupied", self.app.export, self.p, True)

    def test_19_drift(self):
        self.seed()
        self.load()
        self.run_ok({0: "2"})
        (self.p / FILES[1]).write_bytes(self.old[1] + b"# change")
        self.fails("changed", self.app.apply, True)

    def test_20_timeout(self):
        self.seed()
        self.load()
        self.app.timeout = 0.000001
        self.fails("timeout", self.app.preview, {0: "2"})

    def test_21_rollback(self):
        self.seed()
        self.load()
        self.run_ok({0: "2"})
        self.app.apply(True)
        self.assertEqual(self.app.new, pair(self.p))
        app = self.w.Session(self.state, self.uv)
        self.assertEqual(app.open(self.p, self.wh)["recovery"], "applied")
        app.restore(True)
        self.assertEqual(self.old, pair(self.p))

    def interrupt(self):
        self.seed()
        code = """from worker import Session
import os, sys
s = Session(sys.argv[1], sys.argv[2])
s.open(sys.argv[3], sys.argv[4])
s.preview({0:'2'})
replace = os.replace
def write(*args):
    replace(*args)
    if args[1] == s.root / 'pyproject.toml':
        os._exit(73)
os.replace = write
s.apply(True)
"""
        proc = subprocess.run([sys.executable, "-B", "-c", code, str(self.state), self.uv,
                               str(self.p), str(self.wh)], cwd=Path(__file__).parents[1])
        self.assertEqual(proc.returncode, 73)
        self.assertNotEqual(pair(self.p)[0], self.old[0])
        self.assertEqual(pair(self.p)[1], self.old[1])

    def test_22_crash_restart(self):
        self.interrupt()
        self.assertEqual(self.load()["recovery"], "pending")
        self.app.restore(True)
        self.assertEqual(pair(self.p), self.old)

    def test_23_crash_other_editor(self):
        self.interrupt()
        (self.p / FILES[1]).write_bytes(b"editor content")
        self.assertEqual(self.load()["recovery"], "edited")
        self.fails("changed", self.app.restore, True)
        out = self.root / "saved"
        out.mkdir()
        self.app.export(out, True, original=True)
        self.assertEqual(pair(out), self.old)

    def test_24_no_reuse(self):
        self.seed()
        self.load()
        self.run_ok({0: "2"})
        self.fails("conflict", self.app.preview, {0: "999"})
        self.fails("unverified", self.app.apply, True)

    def test_25_injection(self):
        self.seed()
        self.load()
        self.fails("target", self.app.preview, {0: "2; sys_platform=='linux'"})

    def test_26_url_in_lock(self):
        self.seed()
        f = self.p / FILES[1]
        f.write_bytes(f.read_bytes().replace(b"registry =", b"url ="))
        self.fails("source", self.load)

    def test_27_missing_wheel(self):
        self.seed()
        self.load()
        hidden = self.wh / "tide-2.0.0-py3-none-any.whl"
        hidden.rename(self.root / hidden.name)
        self.addCleanup((self.root / hidden.name).rename, hidden)
        self.assertIn("tide", self.fails("conflict", self.app.preview, {0: "2"}).detail)

    def test_28_marker_split(self):
        self.seed(["scribe==1; python_version < '3.12'", "scribe==2; python_version >= '3.12'"])
        self.load()
        self.run_ok({1: "2.1.0"})
        self.assertIn("1.0.0", self.app.new[1].decode())

    def test_29_legacy_dev(self):
        self.seed(["scribe==1"], "[tool.uv]\ndev-dependencies=['islet==1']")
        self.load()
        self.run_ok({1: "2"})

    def test_30_scope(self):
        self.seed()
        (self.p / "uv.toml").write_text('offline = true')
        self.fails("source", self.load)

    def test_31_reduced_explanation(self):
        self.seed(["coast==1", "radial==1", "delta==1", "ocean==1"])
        self.load()
        exc = self.fails("conflict", self.app.preview, {0: "2", 1: "2", 2: "2", 3: "2"})
        self.assertEqual(exc.suspects, ["ocean"])
        self.assertEqual(exc.indices, [3])
        self.assertIn("delta", exc.full)
        self.assertIn("coast", exc.detail)
        self.assertNotIn("interpreter at:", exc.detail)
        self.assertNotIn(str(self.root), exc.detail)

    def test_32_independent_change_after_application(self):
        self.seed()
        self.load()
        self.app.preview({0: "2"})
        self.app.apply(True)
        (self.p / FILES[1]).write_bytes(self.old[1])
        self.assertEqual(self.load()["recovery"], "edited")
        self.fails("changed", self.app.restore, True)

    def test_33_no_build_backend(self):
        self.seed()
        f = self.p / FILES[0]
        f.write_bytes(f.read_bytes() + b'\n[build-system]\nrequires=[]\nbuild-backend="never_import"\n')
        (self.p / "never_import.py").write_text("raise RuntimeError('unexpected build')")
        self.old = pair(self.p)
        self.load()
        self.run_ok({0: "2"})
        self.assertFalse((self.p / ".venv").exists())

    def test_34_guard_source_change_before_restore(self):
        self.seed()
        self.load()
        self.app.preview({0: "2"})
        self.app.apply(True)
        self.load()
        other = self.w.Session(self.state, self.uv)
        other.open(self.p, self.wh)
        other.preview({0: "2.1"})
        other.apply(True)
        self.fails("changed", self.app.restore, True)
