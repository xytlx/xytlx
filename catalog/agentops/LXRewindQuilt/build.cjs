'use strict';
const fs=require('node:fs'),path=require('node:path');
const read=name=>fs.readFileSync(path.join(__dirname,name),'utf8').trim();
const files=['adapter/core.js','web/zip.js','web/app.js'];
const source=read('web/page.html').replace('/*style*/',()=>read('web/style.css'))
  .replace('<!--logo-->',()=>read('icon.svg').replace('<svg ','<svg aria-hidden="true" '))
  .replace('/*modules*/',()=>[
    'const errors='+read('adapter/messages.json')+';',
    'const labels='+read('web/labels.json')+';',
    ...files.map(read)
  ].join('\n'));
fs.writeFileSync(path.join(__dirname,'LXRewindQuilt.html'),source+'\n');
// Finalize only the standalone document, never the browser extension.
;{
  const localFS = require('node:fs');
  const file = require('node:path').join(__dirname, 'LXRewindQuilt.html');
  const page = localFS.readFileSync(file, 'utf8');
  localFS.writeFileSync(file, require('./workspace.cjs')(page));
}
