'use strict';
const fs=require('node:fs'), path=require('node:path');
const read=file=>fs.readFileSync(path.join(__dirname,file),'utf8');
require('./extension/design.js');
const scripts=['extension/core.js','extension/strings.js','extension/design.js','extension/reader.js','web/studio.js'].map(read).join('\n');
if(/<\/script/i.test(scripts))throw Error('Unsafe HTML boundary');
const result=read('web/template.html')
  .replace('<head>',()=>'<head>\n<!--\n'+read('LICENSE')+'-->')
  .replace('<!-- logo -->',()=>read('icon.svg').replace('<svg ','<svg aria-hidden="true" '))
  .replace('/* styles */',()=>globalThis.LXStyle+read('web/styles.css'))
  .replace('/* scripts */',()=>scripts);
fs.writeFileSync(path.join(__dirname,'LXColorChanter.html'),result);
// Finalize only the standalone document, never the browser extension.
;{
  const localFS = require('node:fs');
  const file = require('node:path').join(__dirname, 'LXColorChanter.html');
  const page = localFS.readFileSync(file, 'utf8');
  localFS.writeFileSync(file, require('./workspace.cjs')(page));
}
