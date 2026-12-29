"""Synthetic metadata-only wheels. No installation or build backend."""
from pathlib import Path
import os
import subprocess
import sys
import zipfile

FILES = ("pyproject.toml", "uv.lock")


def wheel(folder, name, version, *deps):
    tag = f"{name.replace('-', '_')}-{version}"
    meta = f"Metadata-Version: 2.1\nName: {name}\nVersion: {version}\n"
    meta += "".join(f"Requires-Dist: {dep}\n" for dep in deps)
    with zipfile.ZipFile(folder / f"{tag}-py3-none-any.whl", "w") as z:
        base = tag + ".dist-info/"
        for filename, text in {
            "METADATA": meta + "\n",
            "WHEEL": "Wheel-Version: 1.0\nGenerator: fixtures\nRoot-Is-Purelib: true\nTag: py3-none-any\n",
            "RECORD": "",
        }.items():
            z.writestr(zipfile.ZipInfo(base + filename), text)


def catalog(folder):
    folder.mkdir(exist_ok=True)
    for name in ("ripple", "spectra", "tide", "scribe", "radial", "islet", "quartz", "wavelet"):
        for v in ("1.0.0", "2.0.0", "2.1.0"):
            wheel(folder, name, v)
    for v in ("1.0.0", "2.0.0", "2.1.0"):
        wheel(folder, "prism", v, f"spectra=={v}", f"tide=={v}")
        wheel(folder, "coast", v, f"prism=={v}", f"ripple=={v}",
              "lost-foam==1" if v.startswith("1") else "kelp==2")
    wheel(folder, "lost-foam", "1.0")
    wheel(folder, "kelp", "2.0")
    wheel(folder, "bay", "1.0.0", "spectra<2")
    wheel(folder, "bay", "2.0.0", "spectra>=2")
    wheel(folder, "delta", "1.0.0")
    wheel(folder, "delta", "2.0.0", "spectra<2")
    wheel(folder, "ocean", "1.0.0")
    wheel(folder, "ocean", "2.0.0", "spectra>=2")


def config(deps, more=""):
    fields = ",\n".join('    "' + dep + '"' for dep in deps)
    text = f"""[project]
name = "shoreline"
version = "0.3.0"
requires-python = ">=3.11"
dependencies = [
{fields},  # keep this note
]
{more}
"""
    return text.replace("\n", "\r\n").encode()


def lock(folder, wh, check=False):
    cmd = ["uv", "lock", "--offline", "--no-config", "--no-python-downloads",
           "--no-build", "--no-index", "--find-links", str(wh), "--python", sys.executable]
    if check:
        cmd.append("--check")
    p = subprocess.run(cmd, cwd=folder, capture_output=True, env={
        k: v for k, v in os.environ.items() if not k.startswith("UV_") or k == "UV_CACHE_DIR"})
    assert not p.returncode, p.stderr.decode(errors="replace")


def sample(base):
    folder, wh = base / "shoreline", base / "wheels"
    folder.mkdir(exist_ok=True)
    catalog(wh)
    data = config(["coast==1.0.0", "radial>=1,<2", "delta==1.0.0", "ocean==1.0.0",
                   "islet==1.0.0; python_version >= '3.11'"],
                  """[project.optional-dependencies]
maps = ["quartz==1.0.0"]
[dependency-groups]
dev = ["scribe==1.0.0", "wavelet==1.0.0"]""")
    (folder / FILES[0]).write_bytes(data)
    lock(folder, wh)
    return folder, wh


if __name__ == "__main__":
    print(sample(Path(sys.argv[1])))
