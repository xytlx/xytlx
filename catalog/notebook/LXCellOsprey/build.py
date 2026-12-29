"""Deterministic local package builder. Requires Python 3.10+ only."""
from pathlib import Path
import base64
import hashlib
import json
import sys
import zipfile

ROOT = Path(__file__).resolve().parent
OUT = Path(sys.argv[1] if len(sys.argv) > 1 else "out")
OUT.mkdir(exist_ok=True, parents=True)


def text(name):
    return (ROOT / name).read_text(encoding="utf-8")


def bundle():
    chunks = ["(()=>{\nconst modules=Object.create(null);",
              "function require(id){return modules[id.split('/').pop().replace(/\\.cjs$/,'')]}"]
    for name in ("vendor/common.cjs", "vendor/lr.cjs", "vendor/highlight.cjs",
                 "vendor/python.cjs", "src/messages.json", "src/python.js",
                 "src/notebook.js", "src/core.js", "src/app.js"):
        key = Path(name).name.removesuffix(".js").removesuffix(".cjs")
        if name == "src/python.js":
            key = "inspect"
        src = text(name)
        if name == "src/core.js":
            src = src.replace("require('./python')", "require('./inspect')")
        if name.endswith(".json"):
            src = "module.exports=" + src
        chunks.append("{const module={exports:{}};\n(function(exports,module,require){\n"
                      + src + "\n})(module.exports,module,require);\nmodules["
                      + json.dumps(key) + "]=module.exports;}")
    chunks.append("})();")
    return "\n".join(chunks).replace("</script", "<\\/script")


def add(archive, name, data):
    entry = zipfile.ZipInfo(name, (2026, 1, 1, 0, 0, 0))
    entry.create_system = 3
    entry.external_attr = 0o100644 << 16
    archive.writestr(entry, data, compress_type=zipfile.ZIP_DEFLATED, compresslevel=9)


pkg = json.loads(text('package.json'))
js = bundle()
license_text = text("LICENSE") + "\n" + text("THIRD-PARTY.txt")
html = (text("src/index.html").replace("__LOGO__", text("icon.svg"))
        .replace("__STYLE__", text("src/style.css"))
        .replace("__SCRIPT__", js) + "\n<!--\n" + license_text + "\n-->\n")
digest = base64.b64encode(hashlib.sha256(js.encode()).digest()).decode()
offline = html.replace("nonce-__NONCE__", "sha256-" + digest).replace(' nonce="__NONCE__"', '')
(OUT / 'LXCellOsprey.html').write_bytes(offline.encode())
manifest = f"""<?xml version="1.0" encoding="utf-8"?>
<PackageManifest Version="2.0.0" xmlns="http://schemas.microsoft.com/developer/vsx-schema/2011">
<Metadata>
 <Identity Language="en-US" Id="{pkg['name']}" Version="{pkg['version']}" Publisher="{pkg['publisher']}"/>
 <DisplayName>{pkg['displayName']}</DisplayName>
 <Description xml:space="preserve">{pkg['description']}</Description>
 <Categories>Notebooks,Visualization</Categories>
 <Properties>
  <Property Id="Microsoft.VisualStudio.Code.Engine" Value="{pkg['engines']['vscode']}"/>
  <Property Id="Microsoft.VisualStudio.Code.ExtensionDependencies" Value=""/>
  <Property Id="Microsoft.VisualStudio.Code.ExtensionKind" Value="workspace"/>
  <Property Id="Microsoft.VisualStudio.Code.ExecutesCode" Value="true"/>
 </Properties>
 <License>extension/LICENSE</License>
 <Icon>extension/icon.png</Icon>
</Metadata>
<Installation><InstallationTarget Id="Microsoft.VisualStudio.Code"/></Installation>
<Dependencies/>
<Assets><Asset Type="Microsoft.VisualStudio.Code.Manifest" Path="extension/package.json" Addressable="true"/>
<Asset Type="Microsoft.VisualStudio.Services.Icons.Default" Path="extension/icon.png" Addressable="true"/></Assets>
</PackageManifest>"""
types = {'json': 'application/json', 'js': 'application/javascript', 'png': 'image/png',
         'html': 'text/html', 'txt': 'text/plain', 'md': 'text/markdown', 'vsixmanifest': 'text/xml'}
content = ('<?xml version="1.0" encoding="utf-8"?>'
           '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
           + ''.join(f'<Default Extension="{k}" ContentType="{v}"/>' for k, v in types.items())
           + '<Override PartName="/extension/LICENSE" ContentType="text/plain"/></Types>')
with zipfile.ZipFile(OUT / 'LXCellOsprey.vsix', 'w') as z:
    add(z, 'extension.vsixmanifest', manifest)
    add(z, '[Content_Types].xml', content)
    add(z, 'extension/reader.html', html)
    for item in ('extension.js', 'package.json', 'src/messages.json', 'LICENSE', 'THIRD-PARTY.txt',
                 'icon.png', 'README.md', 'README.zh-CN.md', 'RIGHTS.md', 'CHANGELOG.md', 'docs/testing.md'):
        add(z, 'extension/' + item, (ROOT / item).read_bytes())
print('Built LXCellOsprey.vsix and LXCellOsprey.html in', OUT)
