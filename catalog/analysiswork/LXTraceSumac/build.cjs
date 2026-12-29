'use strict';
const fs=require('node:fs'), path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,f),'utf8').replace(/\r\n/g,'\n');
const output=read('web/index.html').replace('<!--mark-->',()=>read('icon.svg'))
  .replace('/*css*/',()=>read('web/style.css'))
  .replace('/*logic*/',()=>['adapter/core.cjs','web/plot.js','web/app.js'].map(read).join('\n'));
fs.writeFileSync(path.join(__dirname,'LXTraceSumac.html'),output);
// Finalize only the standalone document, never the browser extension.
;{
  const localFS = require('node:fs');
  const file = require('node:path').join(__dirname, 'LXTraceSumac.html');
  const page = localFS.readFileSync(file, 'utf8');
  localFS.writeFileSync(file, require('./workspace.cjs')(page));
}
