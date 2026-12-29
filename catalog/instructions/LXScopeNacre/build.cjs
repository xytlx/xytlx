'use strict';
const fs=require('node:fs');
const path=require('node:path');
const read=p=>fs.readFileSync(path.join(__dirname,p),'utf8').replace(/\r\n/g,'\n');
const icon=read('icon.svg').trim();
const entries={
  favicon:Buffer.from(icon).toString('base64'),
  style:read('src/style.css'),
  script:[read('src/core.js'),'const emblem='+JSON.stringify(icon)+';','const messages='+read('src/messages.json')+';',read('src/app.js')].join('\n')
};
const page=read('src/page.html').replace(/@@(\w+)@@/g,(_,k)=>entries[k]);
fs.writeFileSync(path.join(__dirname,'LXScopeNacre.html'),page);
// Finalize only the standalone document, never the browser extension.
;{
  const localFS = require('node:fs');
  const file = require('node:path').join(__dirname, 'LXScopeNacre.html');
  const page = localFS.readFileSync(file, 'utf8');
  localFS.writeFileSync(file, require('./workspace.cjs')(page));
}
