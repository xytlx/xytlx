'use strict';
const fs = require('node:fs');
const path = require('node:path');
const read = file => fs.readFileSync(path.join(__dirname,file),'utf8').replace(/\r\n/g,'\n');
const values = {style:read('web/style.css'),icon:read('icon.svg'),
  messages:read('web/messages.json'),sample:read('web/sample.json'),
  core:read('adapter/core.cjs'),app:read('web/app.js')};
const html = read('web/index.html').replace(/@@(\w+)@@/g,(_,key)=>values[key]);
fs.writeFileSync(path.join(__dirname,'LXVarTeasel.html'),html);
// Finalize only the standalone document, never the browser extension.
;{
  const localFS = require('node:fs');
  const file = require('node:path').join(__dirname, 'LXVarTeasel.html');
  const page = localFS.readFileSync(file, 'utf8');
  localFS.writeFileSync(file, require('./workspace.cjs')(page));
}
