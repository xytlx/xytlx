"""Build the isolated test driver from a local product VSIX. Never distribute it."""
import sys
from pathlib import Path
from zipfile import ZipFile

src = Path(__file__).parent / 'driver'
with ZipFile(sys.argv[1]) as product, ZipFile(sys.argv[2], 'x') as archive:
    archive.writestr('[Content_Types].xml', product.read('[Content_Types].xml'))
    xml = product.read('extension.vsixmanifest').decode()
    xml = xml.replace('lx-file-redbud', 'redbud-smoke-driver').replace('xytlx', 'localtest')
    xml = xml.replace('0.1.0', '0.0.1').replace('LXFileRedbud', 'Local smoke tests')
    xml = '\n'.join(line for line in xml.splitlines()
                    if all(x not in line for x in ('<Icon>', '<License>', 'Microsoft.VisualStudio.Services.')))
    archive.writestr('extension.vsixmanifest', xml)
    for name in ('package.json', 'driver.js', 'probe.js'):
        archive.write(src / name, 'extension/' + name)
