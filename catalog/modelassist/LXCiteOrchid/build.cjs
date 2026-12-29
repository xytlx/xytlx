'use strict';
const fs=require('node:fs');
const path=require('node:path');
const read=name=>fs.readFileSync(path.join(__dirname,name),'utf8').replace(/\r\n/g,'\n').trimEnd();
const icons=read('icon.svg');
const pieces={FAV:Buffer.from(icons).toString('base64'),LOGO:icons,SPRIG:read('ui/sprig.svg'),CSS:read('ui/style.css'),
  CODE:[read('adapter/core.cjs'),'const labels = '+read('ui/messages.json')+';',read('ui/app.js')].join('\n')};
const html=read('ui/shell.html').replace(/@@([A-Z]+)@@/g,(_,k)=>pieces[k]);
fs.writeFileSync(path.join(__dirname,'LXCiteOrchid.html'),html+'\n');
// Finalize only the standalone document, never the browser extension.
;{
  const localFS = require('node:fs');
  const file = require('node:path').join(__dirname, 'LXCiteOrchid.html');
  const page = localFS.readFileSync(file, 'utf8');
  localFS.writeFileSync(file, require('./workspace.cjs')(page));
}
