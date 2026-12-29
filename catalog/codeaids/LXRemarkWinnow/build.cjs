'use strict'
const fs = require('node:fs')
const path = require('node:path')
const read = name=>fs.readFileSync(path.join(__dirname,name),'utf8').replace(/\r\n/g,'\n')
const files = {
  license:read('LICENSE'),
  style:read('web/app.css'), logo:read('icon.svg'),
  favicon:Buffer.from(read('icon.svg')).toString('base64'),
  messages:JSON.stringify(JSON.parse(read('web/messages.json'))),
  core:read('adapter/core.cjs'), app:read('web/app.js')
}
const html = read('web/index.html').replace(/\{\{(\w+)\}\}/g,(_,key)=>files[key])
fs.writeFileSync(path.join(__dirname,'LXRemarkWinnow.html'),html)
// Finalize only the standalone document, never the browser extension.
;{
  const localFS = require('node:fs');
  const file = require('node:path').join(__dirname, 'LXRemarkWinnow.html');
  const page = localFS.readFileSync(file, 'utf8');
  localFS.writeFileSync(file, require('./workspace.cjs')(page));
}
