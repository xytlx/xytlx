"""Prepare a pinned compiler or build an offline VSIX. No package scripts."""
import argparse
import base64
import hashlib
import io
import json
import re
import tarfile
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
PIN = "y2TvuxSZPDyQakkFRPZHKFm+KKVqIisdg9/CZwm9ftvKXLP8NRWj38/ODjNbr43SsoXqNuAisEf1GdCxqWcdBw=="
LICENSES = {"LICENSE.txt", "ThirdPartyNoticeText.txt"}
CLI = {"lib/tsc.js", "lib/_tsc.js"}


def compiler(path):
    data = path.read_bytes()
    if base64.b64encode(hashlib.sha512(data).digest()).decode() != PIN:
        raise SystemExit("Expected the official TypeScript 6.0.3 archive. Integrity check failed.")
    with tarfile.open(fileobj=io.BytesIO(data), mode="r:gz") as package:
        for member in package:
            name = member.name.removeprefix("package/")
            if name in LICENSES | CLI | {"lib/typescript.js"} or re.fullmatch(r"lib/lib[\w.]*\.d\.ts", name):
                yield name, package.extractfile(member).read()


def pack(output, vendor):
    meta = json.loads((ROOT / 'package.json').read_text('utf8'))
    template = (ROOT / 'tools/manifest.xml').read_text('utf8')
    files = {
        'extension.vsixmanifest': template.format(**meta, engine=meta['engines']['vscode']).encode(),
        '[Content_Types].xml': (ROOT / 'tools/types.xml').read_bytes()
    }
    for name in ('package.json', 'LICENSE', 'RIGHTS.md', 'README.md', 'README.zh-CN.md',
                 'media/icon.png', 'media/icon.svg', 'media/view.js', 'media/style.css',
                 'media/messages.json', 'src/extension.js', 'src/baseline.js',
                 'src/runner.js', 'src/compiler.js'):
        files['extension/' + name] = (ROOT / name).read_bytes()
    for name, data in vendor.items():
        if name not in CLI:
            files['extension/vendor/' + name] = data
    with zipfile.ZipFile(output, 'w') as archive:
        for name, data in sorted(files.items()):
            archive.writestr(zipfile.ZipInfo(name), data, compress_type=zipfile.ZIP_DEFLATED, compresslevel=9)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument('typescript', type=Path)
    parser.add_argument('--prepare', action='store_true', help='Extract local test tools instead of packaging')
    parser.add_argument('--out', type=Path, default=ROOT / 'LXTypeHeron.vsix')
    args = parser.parse_args()
    entries = dict(compiler(args.typescript))
    if args.prepare:
        for filename, body in entries.items():
            target = ROOT / 'vendor' / filename
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_bytes(body)
    else:
        pack(args.out, entries)
