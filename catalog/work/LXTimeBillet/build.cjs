'use strict'
const fs=require('node:fs')
const read=file=>fs.readFileSync(require('node:path').join(__dirname,file),'utf8').replace(/\r\n/g,'\n').trim()
const icon=read('icon.svg')
const parts={
  favicon:'data:image/svg+xml;base64,'+Buffer.from(icon).toString('base64'),
  icon, css:read('src/style.css'), core:read('src/core.js'),
  messages:JSON.stringify(JSON.parse(read('messages.json'))).replaceAll('<','\\u003c'),
  app:read('src/app.js')
}
const html=read('src/shell.html').replace(/<!--(\w+)-->/g,(_,key)=>parts[key])
fs.writeFileSync(require('node:path').join(__dirname,'LXTimeBillet.html'),html+'\n')
// Finalize only the standalone document, never the browser extension.
;{
  const localFS = require('node:fs');
  const file = require('node:path').join(__dirname, 'LXTimeBillet.html');
  const page = localFS.readFileSync(file, 'utf8');
  localFS.writeFileSync(file, require('./workspace.cjs')(page));
}
