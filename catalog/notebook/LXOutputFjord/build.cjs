'use strict';
const fs=require('node:fs');
const path=require('node:path');
const read=name=>fs.readFileSync(path.join(__dirname,name),'utf8').replace(/\r\n/g,'\n');
const bundle=read('shell.html').replace(/\{\{([\w.]+)\}\}/g,(_,name)=>
  name==='logo'?'data:image/svg+xml;base64,'+Buffer.from(read('icon.svg')).toString('base64'):read(name));
const script=bundle.match(/<script>([\s\S]+)<\/script>/)[1];
const digest=require('node:crypto').createHash('sha256').update(script).digest('base64');
fs.writeFileSync(path.join(__dirname,'LXOutputFjord.html'),bundle.replace("script-src 'unsafe-inline'","script-src 'sha256-"+digest+"'"));
// Finalize only the standalone document, never the browser extension.
;{
  const localFS = require('node:fs');
  const file = require('node:path').join(__dirname, 'LXOutputFjord.html');
  const page = localFS.readFileSync(file, 'utf8');
  localFS.writeFileSync(file, require('./workspace.cjs')(page));
}
