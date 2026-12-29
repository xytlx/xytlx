'use strict';
const fs=require('node:fs');
const path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,f),'utf8').replace(/\r\n/g,'\n');
const logo=read('icon.svg');
const parts={logo,favicon:Buffer.from(logo).toString('base64'),messages:read('web/messages.json'),
  style:read('web/style.css'),core:read('adapter/core.cjs'),ui:read('web/ui.js')};
const html=read('web/index.html').replace(/{{(\w+)}}/g,(_,k)=>parts[k]);
fs.writeFileSync(path.join(__dirname,'LXIgnoreEspalier.html'),html);
// Finalize only the standalone document, never the browser extension.
;{
  const localFS = require('node:fs');
  const file = require('node:path').join(__dirname, 'LXIgnoreEspalier.html');
  const page = localFS.readFileSync(file, 'utf8');
  localFS.writeFileSync(file, require('./workspace.cjs')(page));
}
