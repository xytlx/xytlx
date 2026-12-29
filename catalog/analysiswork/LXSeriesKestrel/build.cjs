'use strict';
const fs=require('node:fs');
const path=require('node:path');
const read=name=>fs.readFileSync(path.join(__dirname,name),'utf8').replace(/\r\n/g,'\n').trimEnd();
const html=read('web/index.html').replace(/@@([a-z./]+)@@/g,(_,name)=>read(name));
if(html.includes('@@')) throw Error('Unresolved template');
fs.writeFileSync(path.join(__dirname,'LXSeriesKestrel.html'),html+'\n','utf8');
// Finalize only the standalone document, never the browser extension.
;{
  const localFS = require('node:fs');
  const file = require('node:path').join(__dirname, 'LXSeriesKestrel.html');
  const page = localFS.readFileSync(file, 'utf8');
  localFS.writeFileSync(file, require('./workspace.cjs')(page));
}
