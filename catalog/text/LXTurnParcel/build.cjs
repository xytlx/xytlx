'use strict';
const fs = require('node:fs');
const path = require('node:path');
const read = file => fs.readFileSync(path.join(__dirname,file),'utf8').replace(/\r\n/g,'\n');
const icon = read('icon.svg').trim();
const labels = read('src/messages.json');
JSON.parse(labels);
const parts = {
  favicon:'data:image/svg+xml;base64,' + Buffer.from(icon).toString('base64'),
  license:read('LICENSE').trim(), icon, css:read('src/style.css'), core:read('src/core.js'),
  messages:labels.replaceAll('<','\\u003c'), app:read('src/app.js')
};
const html = read('src/index.html').replace(/\{\{(\w+)\}\}/g,(_,name)=>{
  if (!Object.hasOwn(parts,name)) throw Error(name);
  return parts[name];
});
fs.writeFileSync(path.join(__dirname,'LXTurnParcel.html'),html);
// Finalize only the standalone document, never the browser extension.
;{
  const localFS = require('node:fs');
  const file = require('node:path').join(__dirname, 'LXTurnParcel.html');
  const page = localFS.readFileSync(file, 'utf8');
  localFS.writeFileSync(file, require('./workspace.cjs')(page));
}
