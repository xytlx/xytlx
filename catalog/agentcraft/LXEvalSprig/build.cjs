'use strict';
const fs=require('node:fs');
const path=require('node:path');
const read=file=>fs.readFileSync(path.join(__dirname,file),'utf8').replace(/\r\n/g,'\n').trimEnd();
const icon=read('icon.svg');
const out=read('ui/page.html').replace(/\{\{(\w+)\}\}/g,(_,key)=>({
  license:read('LICENSE'),icon,uri:'data:image/svg+xml;base64,'+Buffer.from(icon).toString('base64'),
  css:read('ui/style.css'),core:read('adapter/core.cjs'),logic:read('ui/app.js'),
  locales:read('ui/messages.json'),sample:read('adapter/example.json')
})[key]);
fs.writeFileSync(path.join(__dirname,'LXEvalSprig.html'),out+'\n');
// Finalize only the standalone document, never the browser extension.
;{
  const localFS = require('node:fs');
  const file = require('node:path').join(__dirname, 'LXEvalSprig.html');
  const page = localFS.readFileSync(file, 'utf8');
  localFS.writeFileSync(file, require('./workspace.cjs')(page));
}
