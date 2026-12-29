'use strict';
// No packages or remote assets. Keep the extension scripts separate under MV3.
const fs=require('node:fs');
const path=require('node:path');
const file=name=>path.join(__dirname,'extension',name);
const read=name=>fs.readFileSync(file(name),'utf8');
const write=(name,s)=>fs.writeFileSync(file(name),s);
write('locale.js','const messages = '+read('messages.json').trimEnd()+';\n');
const page=fs.readFileSync(path.join(__dirname,'workspace.html'),'utf8')
  .replace('<!-- brand -->',()=>fs.readFileSync(path.join(__dirname,'icon.svg'),'utf8').replace('<svg ','<svg aria-hidden="true" '))
  .replace('<!-- coast -->',()=>fs.readFileSync(path.join(__dirname,'coast.svg'),'utf8'));
const scripts=['locale.js','core.js','capture.js','render.js','app.js'];
const ext=page.replace('<!-- scripts -->',scripts.map(s=>'<script src="'+s+'"></script>').join('\n'));
write('editor.html',ext);
const offline=page.replace('</head>',()=>'<!--\n'+read('LICENSE')+'-->\n</head>').replace('<!-- policy -->','<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; script-src \'unsafe-inline\'; form-action \'none\'; base-uri \'none\'">')
  .replace('<link rel="stylesheet" href="style.css">',()=>'<style>\n'+read('style.css')+'</style>')
  .replace('<!-- scripts -->',()=>scripts.map(s=>'<script>\n'+read(s)+'</script>').join('\n'));
fs.writeFileSync(path.join(__dirname,'LXClipReedlet.html'),offline);
// Finalize only the standalone document, never the browser extension.
;{
  const localFS = require('node:fs');
  const file = require('node:path').join(__dirname, 'LXClipReedlet.html');
  const page = localFS.readFileSync(file, 'utf8');
  localFS.writeFileSync(file, require('./workspace.cjs')(page));
}
