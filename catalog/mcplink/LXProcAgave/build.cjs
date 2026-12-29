'use strict';
const fs=require('node:fs');
const path=require('node:path');
const read=file=>fs.readFileSync(path.join(__dirname,file),'utf8').replace(/\r\n/g,'\n').trim();
const icon=read('icon.svg');
const html=read('web/index.html').replaceAll('%%ICON%%',icon).replace('%%CSS%%',()=>read('web/style.css'))
  .replace('%%CODE%%',()=>[read('adapter/core.cjs'),read('web/app.js')].join('\n'));
fs.writeFileSync(path.join(__dirname,'LXProcAgave.html'),html+'\n');
// Finalize only the standalone document, never the browser extension.
;{
  const localFS = require('node:fs');
  const file = require('node:path').join(__dirname, 'LXProcAgave.html');
  const page = localFS.readFileSync(file, 'utf8');
  localFS.writeFileSync(file, require('./workspace.cjs')(page));
}
