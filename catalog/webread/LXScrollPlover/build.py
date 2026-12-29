"""Build the extension and local guide with Python 3.10+ and Git."""
from pathlib import Path
from hashlib import sha256
import json
import subprocess
import sys
import zipfile

ROOT = Path(__file__).resolve().parent
NAME = "LXScrollPlover"
FILES = ("manifest.json icon.svg icon16.png icon32.png icon48.png icon128.png "
         "ui.css popup.html popup.mjs controller.mjs review.html review.mjs "
         "core.mjs lang.mjs messages.json").split()


def git(*args):
    return subprocess.check_output(["git", *args], cwd=ROOT)


def build(folder, source):
    folder.mkdir(parents=True, exist_ok=True)
    if any(folder.iterdir()):
        raise SystemExit("Use an empty output folder.")
    if source and git("status", "--porcelain").strip():
        raise SystemExit("Commit changes before building source.")
    ext = ROOT / "extension"
    assert json.loads((ext / "manifest.json").read_bytes())["version"] == "0.1.0"
    with zipfile.ZipFile(folder / (NAME + "-Extension.zip"), "w") as z:
        for name in FILES + ["LICENSE", "RIGHTS.md"]:
            path = (ROOT if name in ("LICENSE", "RIGHTS.md") else ext) / name
            if path.is_symlink():
                raise ValueError(name)
            info = zipfile.ZipInfo(name, (2026, 1, 1, 0, 0, 0))
            info.create_system = 3
            info.external_attr = 0o100644 << 16
            z.writestr(info, path.read_bytes(), compress_type=zipfile.ZIP_DEFLATED)
    guide = NAME + ".html"
    (folder / guide).write_bytes((ROOT / guide).read_bytes())
    if source:
        git("archive", "--format=zip", "--prefix=" + NAME + "/",
            "-o", str(folder / (NAME + "-Source.zip")), "HEAD")
    sums = "".join(sha256(p.read_bytes()).hexdigest() + "  " + p.name + "\n"
                   for p in sorted(folder.iterdir()))
    (folder / "SHA256SUMS.txt").write_bytes(sums.encode("utf-8"))


if __name__ == "__main__":
    if len(sys.argv) not in (2, 3) or (len(sys.argv) == 3 and sys.argv[2] != "--source"):
        raise SystemExit("Usage: python -B build.py EMPTY_DIRECTORY [--source]")
    build(Path(sys.argv[1]).resolve(), "--source" in sys.argv)
