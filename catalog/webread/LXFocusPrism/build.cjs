'use strict';
const fs=require('node:fs');
const path=require('node:path');
const read=file=>fs.readFileSync(path.join(__dirname,file),'utf8').replace(/\r\n/g,'\n');
const [tools,selection,dialogs]=read('offline.html').split('<!-- split -->').map(part=>part.trim());
const scripts=['extension/core.js','sample.js','landscape.js','extension/reader.js','offline.js'].map(read);
const html=read('extension/reader.html')
 .replace('<link rel="stylesheet" href="style.css">',()=>`<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<style>${read('extension/style.css')}</style>`)
 .replace('<head>',()=>'<head>\n<!--\n'+read('LICENSE')+'-->')
 .replace('id="back"','id="back" hidden').replace('data-t="back"','data-t="restore"')
 .replace('<!-- offline-tools -->',()=>tools)
 .replace('<!-- offline-selection -->',()=>selection)
 .replace('<!-- offline-dialogs -->',()=>dialogs)
 .replace(/<script src=[\s\S]*?<\/body>/,()=>scripts.map(s=>'<script>\n'+s+'\n</script>').join('\n')+'\n</body>');
fs.writeFileSync(path.join(__dirname,'LXFocusPrism.html'),html);
// Finalize only the standalone document, never the browser extension.
;{
  const localFS = require('node:fs');
  const file = require('node:path').join(__dirname, 'LXFocusPrism.html');
  const page = localFS.readFileSync(file, 'utf8');
  localFS.writeFileSync(file, require('./workspace.cjs')(page));
}
