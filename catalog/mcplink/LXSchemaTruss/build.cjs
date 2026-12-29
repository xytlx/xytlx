'use strict';
const fs=require('node:fs');
const path=require('node:path');
const read=name=>fs.readFileSync(path.join(__dirname,name),'utf8').replaceAll('\r\n','\n').trimEnd();
const assets={
  css:read('ui/style.css'),
  icon:read('icon.svg').replace('<svg ','<svg aria-hidden="true" '),
  favicon:Buffer.from(read('icon.svg')).toString('base64'),
  core:read('adapter/core.cjs'),
  strings:JSON.stringify(JSON.parse(read('ui/messages.json'))),
  app:read('ui/app.js')
};
const html=read('ui/index.html').replace(/@@(\w+)@@/g,(_,key)=>assets[key]);
fs.writeFileSync(path.join(__dirname,'LXSchemaTruss.html'),html+'\n');
// Finalize only the standalone document, never the browser extension.
;{
  const localFS = require('node:fs');
  const file = require('node:path').join(__dirname, 'LXSchemaTruss.html');
  const page = localFS.readFileSync(file, 'utf8');
  localFS.writeFileSync(file, require('./workspace.cjs')(page));
}
