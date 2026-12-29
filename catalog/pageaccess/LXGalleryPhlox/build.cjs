// Bundle the two independent entry points. No package install or network.
const fs = require('node:fs');
const path = require('node:path');
const read = name => fs.readFileSync(path.join(__dirname,name),'utf8').replace(/\r\n/g,'\n');
const write = (name, value) => fs.writeFileSync(path.join(__dirname,name),value);
const shared = "const strings="+read('src/messages.json')+';\nconst logo='+JSON.stringify(read('icon.svg'))+';\n'+
  read('src/core.js')+read('src/view.js');
const common = read('src/base.css');
const wrap = code => "(() => {\n'use strict';\n"+shared+code+"\n})();\n";
const script = wrap(read('src/samples.js')+read('src/local.js')+'startLocal();');
const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; base-uri 'none'; form-action 'none'">
<meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="icon" href="data:image/svg+xml;base64,${Buffer.from(read('icon.svg')).toString('base64')}">
<title>LXGalleryPhlox</title>
<style>${common+read('src/local.css')}</style>
</head>
<body>
<div id="panel"></div>
<script>${script}</script>
</body>
</html>
`;
write('LXGalleryPhlox.html',html);
write('extension/content.js',wrap('const styleText='+JSON.stringify(common+read('src/page.css'))+';\n'+read('src/page.js')+'startPage();'));
write('extension/LICENSE',read('LICENSE'));
