"""Create a local VSIX using only the Python standard library."""
import json
from pathlib import Path
from sys import argv
from xml.sax.saxutils import escape
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

root = Path(__file__).resolve().parent
ext = root / 'extension'
m = json.loads((ext / 'package.json').read_text('utf-8'))
types = '''<?xml version="1.0" encoding="utf-8"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="json" ContentType="application/json"/>
  <Default Extension="js" ContentType="application/javascript"/>
  <Default Extension="css" ContentType="text/css"/>
  <Default Extension="png" ContentType="image/png"/>
  <Default Extension="svg" ContentType="image/svg+xml"/>
  <Default Extension="md" ContentType="text/markdown"/>
  <Default Extension="vsixmanifest" ContentType="text/xml"/>
  <Override PartName="/extension/LICENSE" ContentType="text/plain"/>
</Types>'''
manifest = f'''<?xml version="1.0" encoding="utf-8"?>
<PackageManifest Version="2.0.0" xmlns="http://schemas.microsoft.com/developer/vsx-schema/2011" xmlns:d="http://schemas.microsoft.com/developer/vsx-schema-design/2011">
  <Metadata>
    <Identity Language="en-US" Id="{m['name']}" Version="{m['version']}" Publisher="{m['publisher']}"/>
    <DisplayName>{m['displayName']}</DisplayName>
    <Description xml:space="preserve">{escape(m['description'])}</Description>
    <Tags>notebook,draft</Tags><Categories>Notebooks</Categories>
    <Properties>
      <Property Id="Microsoft.VisualStudio.Code.Engine" Value="{m['engines']['vscode']}"/>
      <Property Id="Microsoft.VisualStudio.Code.ExtensionKind" Value="workspace"/>
      <Property Id="Microsoft.VisualStudio.Code.ExecutesCode" Value="true"/>
    </Properties>
    <License>extension/LICENSE</License><Icon>extension/icon.png</Icon>
  </Metadata>
  <Installation><InstallationTarget Id="Microsoft.VisualStudio.Code"/></Installation>
  <Dependencies/>
  <Assets>
    <Asset Type="Microsoft.VisualStudio.Code.Manifest" Path="extension/package.json" Addressable="true"/>
    <Asset Type="Microsoft.VisualStudio.Services.Content.License" Path="extension/LICENSE" Addressable="true"/>
    <Asset Type="Microsoft.VisualStudio.Services.Icons.Default" Path="extension/icon.png" Addressable="true"/>
    <Asset Type="Microsoft.VisualStudio.Services.Content.Details" Path="extension/README.md" Addressable="true"/>
  </Assets>
</PackageManifest>'''
parts = {'[Content_Types].xml': types.encode(), 'extension.vsixmanifest': manifest.encode()}
for item in ('package.json','icon.png','icon.svg','core.js','main.js','page.js','ui.js','style.css'):
    parts['extension/'+item] = (ext/item).read_bytes()
for item in ('LICENSE','RIGHTS.md','README.md','README.zh-CN.md','docs/preview.png','docs/testing.md'):
    parts['extension/'+item] = (root/item).read_bytes()
with ZipFile(argv[1] if len(argv)>1 else 'LXDraftCitrine.vsix', 'w') as archive:
    for key, data in sorted(parts.items()):
        info = ZipInfo(key, (2026, 1, 1, 0, 0, 0))
        info.create_system = 3
        info.external_attr = 0o100644 << 16
        archive.writestr(info, data, compress_type=ZIP_DEFLATED, compresslevel=9)
