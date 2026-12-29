"""Build the desktop VSIX using only Python's standard library."""
from pathlib import Path
from xml.sax.saxutils import escape
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED
import json
import sys

root = Path(__file__).resolve().parents[1]
p = json.loads((root / 'package.json').read_text(encoding='utf-8'))
members = ['package.json', 'LICENSE', 'README.md', 'README.zh-CN.md', 'RIGHTS.md', 'docs/testing.md',
           'src/extension.js', 'src/history.js', 'src/diff.js', 'src/messages.json',
           'media/icon.png', 'media/icon.svg', 'media/panel.css', 'media/panel.js']
manifest = f'''<?xml version="1.0" encoding="utf-8"?>
<PackageManifest Version="2.0.0" xmlns="http://schemas.microsoft.com/developer/vsx-schema/2011">
  <Metadata>
    <Identity Language="en-US" Id="{p["name"]}" Version="{p["version"]}" Publisher="{p["publisher"]}"/>
    <DisplayName>{p["displayName"]}</DisplayName>
    <Description xml:space="preserve">{escape(p["description"])}</Description>
    <Categories>Other</Categories>
    <Properties>
      <Property Id="Microsoft.VisualStudio.Code.Engine" Value="{p["engines"]["vscode"]}"/>
      <Property Id="Microsoft.VisualStudio.Code.ExtensionKind" Value="ui"/>
      <Property Id="Microsoft.VisualStudio.Code.ExecutesCode" Value="true"/>
    </Properties>
    <License>extension/LICENSE</License>
    <Icon>extension/media/icon.png</Icon>
  </Metadata>
  <Installation><InstallationTarget Id="Microsoft.VisualStudio.Code"/></Installation>
  <Dependencies/>
  <Assets>
    <Asset Type="Microsoft.VisualStudio.Code.Manifest" Path="extension/package.json" Addressable="true"/>
    <Asset Type="Microsoft.VisualStudio.Services.Content.Details" Path="extension/README.md" Addressable="true"/>
    <Asset Type="Microsoft.VisualStudio.Services.Content.License" Path="extension/LICENSE" Addressable="true"/>
    <Asset Type="Microsoft.VisualStudio.Services.Icons.Default" Path="extension/media/icon.png" Addressable="true"/>
  </Assets>
</PackageManifest>'''
types = {'vsixmanifest':'text/xml', 'json':'application/json', 'js':'application/javascript',
         'png':'image/png', 'svg':'image/svg+xml', 'md':'text/markdown', 'css':'text/css'}
content = '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' + ''.join(
    f'<Default Extension="{ext}" ContentType="{typ}"/>' for ext,typ in types.items()
) + '<Override PartName="/extension/LICENSE" ContentType="text/plain"/></Types>'

if len(sys.argv) != 2 or Path(sys.argv[1]).suffix != '.vsix':
    sys.exit('Usage: python tools/build.py output.vsix')
data = {'[Content_Types].xml':content.encode(), 'extension.vsixmanifest':manifest.encode()}
data.update({'extension/'+name:(root/name).read_bytes() for name in members})
with ZipFile(sys.argv[1], 'w') as archive:
    for name, payload in data.items():
        member = ZipInfo(name, (2026, 1, 1, 0, 0, 0))
        member.create_system = 3
        member.external_attr = 0o100644 << 16
        archive.writestr(member, payload, compress_type=ZIP_DEFLATED)
