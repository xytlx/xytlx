'use strict';
const fs=require('node:fs');
const path=require('node:path');
const read=name=>fs.readFileSync(path.join(__dirname,name),'utf8').replace(/\r\n/g,'\n').trimEnd();
const svg=read('icon.svg');
const js=['extension/core.js','extension/ui.js','web/sample.js','web/app.js'].map(read).join('\n');
const html=read('web/index.html').replace('@@MARK@@',()=>svg)
  .replace('<html lang="en">',()=>'<html lang="en">\n<!--\n'+read('LICENSE')+'\n-->')
  .replace('@@FAV@@',Buffer.from(svg).toString('base64'))
  .replace('@@CSS@@',()=>read('web/styles.css'))
  .replace('@@JS@@',()=>js);
fs.writeFileSync(path.join(__dirname,'LXChannelOriel.html'),html+'\n');
// Finalize only the standalone document, never the browser extension.
;{
  const localFS = require('node:fs');
  const file = require('node:path').join(__dirname, 'LXChannelOriel.html');
  const page = localFS.readFileSync(file, 'utf8');
  localFS.writeFileSync(file, require('./workspace.cjs')(page));
}
