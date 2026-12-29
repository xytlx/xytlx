'use strict';
const fs=require('node:fs');
const path=require('node:path');
const read=name=>fs.readFileSync(path.join(__dirname,name),'utf8').replace(/\r\n/g,'\n').trim();
const source=read('web/index.html')
  .replace('<!--ICON-->',()=>read('icon.svg'))
  .replace('/*STYLE*/',()=>read('web/style.css'))
  .replace('/*CORE*/',()=>read('adapter/core.cjs'))
  .replace('/*APP*/',()=>read('web/app.js').replace('/*WORDS*/',()=>read('web/messages.json')));
fs.writeFileSync(path.join(__dirname,'LXRefSedum.html'),source+'\n');
// Finalize only the standalone document, never the browser extension.
;{
  const localFS = require('node:fs');
  const file = require('node:path').join(__dirname, 'LXRefSedum.html');
  const page = localFS.readFileSync(file, 'utf8');
  localFS.writeFileSync(file, require('./workspace.cjs')(page));
}
