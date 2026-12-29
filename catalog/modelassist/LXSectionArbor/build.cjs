'use strict';
const fs=require('node:fs');
const path=require('node:path');
const read=name=>fs.readFileSync(path.join(__dirname,name),'utf8').replace(/\r\n/g,'\n');
const logo=read('icon.svg').trim();
const parts={logo,icon:'data:image/svg+xml,'+encodeURIComponent(logo),
  css:read('ui/style.css'),core:read('adapter/core.cjs'),app:read('ui/app.js'),
  sample:JSON.stringify(read('ui/example.md')).replace(/</g,'\\u003c')};
const html=read('ui/page.html').replace(/%%(\w+)%%/g,(_,key)=>parts[key]);
fs.writeFileSync(path.join(__dirname,'LXSectionArbor.html'),html);
// Finalize only the standalone document, never the browser extension.
;{
  const localFS = require('node:fs');
  const file = require('node:path').join(__dirname, 'LXSectionArbor.html');
  const page = localFS.readFileSync(file, 'utf8');
  localFS.writeFileSync(file, require('./workspace.cjs')(page));
}
