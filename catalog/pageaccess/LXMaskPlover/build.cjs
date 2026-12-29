'use strict';
const fs=require('node:fs');
const path=require('node:path');
const read=file=>fs.readFileSync(path.join(__dirname,file),'utf8').replace(/\r\n/g,'\n');
const source=read('web/index.html')
  .replace('<!doctype html>',()=> '<!doctype html>\n<!--\n'+read('LICENSE')+'-->')
  .replace('<!--MARK-->',()=>read('icon.svg').replace('<svg ','<svg aria-hidden="true" '))
  .replace('<!--COAST-->',()=>read('web/scene.svg'))
  .replace('/*STYLE*/',()=>['extension/rules.css','web/app.css'].map(read).join('\n'))
  .replace('/*SCRIPT*/',()=>['extension/core.js','extension/reader.js','extension/ui.js','web/app.js'].map(read).join('\n'));
fs.writeFileSync(path.join(__dirname,'LXMaskPlover.html'),source);
// Finalize only the standalone document, never the browser extension.
;{
  const localFS = require('node:fs');
  const file = require('node:path').join(__dirname, 'LXMaskPlover.html');
  const page = localFS.readFileSync(file, 'utf8');
  localFS.writeFileSync(file, require('./workspace.cjs')(page));
}
