'use strict';
const fs=require('node:fs');
const path=require('node:path');
const read=file=>fs.readFileSync(path.join(__dirname,file),'utf8').replace(/\r\n/g,'\n');
const files=['adapter/errors.cjs','adapter/queue.cjs','web/app.js'];
const script=files.map(read).join('\n');
if(/<\/script/i.test(script))throw Error('Unexpected end tag');
const html=read('web/index.html')
  .replace('/* STYLE */',()=>read('web/style.css'))
  .replace('<!-- LOGO -->',()=>read('icon.svg'))
  .replace('/* APP */',()=>script);
fs.writeFileSync(path.join(__dirname,'LXSwarmTides.html'),html);
// Finalize only the standalone document, never the browser extension.
;{
  const localFS = require('node:fs');
  const file = require('node:path').join(__dirname, 'LXSwarmTides.html');
  const page = localFS.readFileSync(file, 'utf8');
  localFS.writeFileSync(file, require('./workspace.cjs')(page));
}
