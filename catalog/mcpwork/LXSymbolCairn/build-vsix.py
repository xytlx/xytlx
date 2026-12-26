"""Build a fresh LXSymbolCairn.vsix using Python's standard library."""
from pathlib import Path
import sys
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

root = Path(__file__).resolve().parent
target = Path(sys.argv[1] if len(sys.argv) > 1 else 'LXSymbolCairn.vsix')
entries = {'[Content_Types].xml': 'editor/types.xml',
           'extension.vsixmanifest': 'editor/extension.vsixmanifest',
           'extension/core.cjs': 'adapter/core.cjs', 'extension/LICENSE': 'LICENSE'}
for name in ('README.md', 'package.json', 'icon.png', 'extension.cjs'):
    entries['extension/' + name] = 'editor/' + name
with ZipFile(target, 'x') as bundle:
    for name, source in sorted(entries.items()):
        info = ZipInfo(name, (2026, 1, 1, 0, 0, 0))
        info.create_system = 3
        info.external_attr = 0o100644 << 16
        bundle.writestr(info, (root / source).read_bytes(), compress_type=ZIP_DEFLATED)
print(target.name)
