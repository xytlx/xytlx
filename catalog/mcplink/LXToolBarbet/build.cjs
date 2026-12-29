'use strict';
const fs=require('node:fs');
const path=require('node:path');
const read=file=>fs.readFileSync(path.join(__dirname,file),'utf8').replace(/\r\n/g,'\n').trim();
const logo=read('icon.svg');
const parts={
  logo, favicon:Buffer.from(logo).toString('base64'),css:read('web/main.css'),
  messages:JSON.stringify(JSON.parse(read('web/messages.json'))),
  core:read('adapter/core.cjs'),app:read('web/app.js')
};
const html=read('web/index.html').replace(/@@(\w+)@@/g,(_,key)=>parts[key]);
fs.writeFileSync(path.join(__dirname,'LXToolBarbet.html'),html+'\n');
// Finalize only the standalone document, never the browser extension.
;{
  const localFS = require('node:fs');
  const file = require('node:path').join(__dirname, 'LXToolBarbet.html');
  const page = localFS.readFileSync(file, 'utf8');
  localFS.writeFileSync(file, require('./workspace.cjs')(page));
}
