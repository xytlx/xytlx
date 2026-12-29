"""Build an offline VSIX with Python 3.10+ and no third-party packages."""
import json
import sys
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo
from xml.sax.saxutils import escape

ROOT = Path(__file__).resolve().parents[1]
FILES = (
    "package.json", "LICENSE", "RIGHTS.md", "README.md", "README.zh-CN.md",
    "src/extension.js", "src/engine.js", "src/messages.json",
    "media/view.css", "media/view.js", "media/icon.png", "docs/testing.md",
)
TYPES = dict(json="application/json", vsixmanifest="text/xml", js="text/javascript",
             css="text/css", png="image/png", md="text/markdown", txt="text/plain")
m = json.loads((ROOT / "package.json").read_text("utf8"))
manifest = f'''<?xml version="1.0" encoding="utf-8"?>
<PackageManifest Version="2.0.0" xmlns="http://schemas.microsoft.com/developer/vsx-schema/2011" xmlns:d="http://schemas.microsoft.com/developer/vsx-schema-design/2011">
<Metadata>
<Identity Language="en-US" Id="{m['name']}" Version="{m['version']}" Publisher="{m['publisher']}"/>
<DisplayName>{escape(m['displayName'])}</DisplayName>
<Description xml:space="preserve">{escape(m['description'])}</Description>
<Categories>Other</Categories>
<Properties>
<Property Id="Microsoft.VisualStudio.Code.Engine" Value="{m['engines']['vscode']}"/>
<Property Id="Microsoft.VisualStudio.Code.ExtensionKind" Value="ui"/>
<Property Id="Microsoft.VisualStudio.Code.ExecutesCode" Value="true"/>
</Properties>
<License>extension/LICENSE.txt</License><Icon>extension/media/icon.png</Icon>
</Metadata>
<Installation><InstallationTarget Id="Microsoft.VisualStudio.Code"/></Installation>
<Dependencies/>
<Assets>
<Asset Type="Microsoft.VisualStudio.Code.Manifest" Path="extension/package.json" d:Addressable="true"/>
<Asset Type="Microsoft.VisualStudio.Services.Content.Details" Path="extension/README.md" d:Addressable="true"/>
<Asset Type="Microsoft.VisualStudio.Services.Content.License" Path="extension/LICENSE.txt" d:Addressable="true"/>
<Asset Type="Microsoft.VisualStudio.Services.Icons.Default" Path="extension/media/icon.png" d:Addressable="true"/>
</Assets>
</PackageManifest>'''
types = '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' + ''.join(
    f'<Default Extension="{ext}" ContentType="{mime}"/>' for ext, mime in TYPES.items()) + '</Types>'
folder = Path(sys.argv[1]) if len(sys.argv) > 1 else Path.cwd()
folder.mkdir(exist_ok=True, parents=True)
output = folder / f"{m['displayName']}-{m['version']}.vsix"
with ZipFile(output, "w") as package:
    for name, data in [("extension.vsixmanifest", manifest), ("[Content_Types].xml", types)] + [
        ("extension/" + ("LICENSE.txt" if file == "LICENSE" else file), (ROOT / file).read_bytes())
        for file in FILES
    ]:
        package.writestr(ZipInfo(name), data, compress_type=ZIP_DEFLATED)
print(output.name)
