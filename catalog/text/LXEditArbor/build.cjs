'use strict';
const fs=require('node:fs');
const path=require('node:path');
const read=name=>fs.readFileSync(path.join(__dirname,name),'utf8').replace(/\r\n/g,'\n').trimEnd();
const icon=read('icon.svg');
const values={
  LICENSE:read('LICENSE'),
  FAVICON:'data:image/svg+xml;base64,'+Buffer.from(icon).toString('base64'),
  ICON:icon, CSS:read('src/style.css'), CORE:read('src/core.js'),
  MESSAGES:read('src/messages.json'), APP:read('src/app.js')
};
const html=read('src/index.html').replace(/@@([A-Z]+)@@/g,(_,id)=>values[id])+'\n';
fs.writeFileSync(path.join(__dirname,'LXEditArbor.html'),html);
// Finalize only the standalone document, never the browser extension.
;{
  const localFS = require('node:fs');
  const file = require('node:path').join(__dirname, 'LXEditArbor.html');
  const page = localFS.readFileSync(file, 'utf8');
  localFS.writeFileSync(file, require('./workspace.cjs')(page));
}
