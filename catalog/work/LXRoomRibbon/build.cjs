'use strict'
const fs = require('node:fs')
const path = require('node:path')
const read = name => fs.readFileSync(path.join(__dirname,name),'utf8').replace(/\r\n/g,'\n')
const logo = read('icon.svg').trim()
const messages = JSON.parse(read('src/messages.json'))
const assets = {
  LOGO:'data:image/svg+xml;base64,'+Buffer.from(logo).toString('base64'),
  STYLE:read('src/style.css'),
  SCRIPT:read('src/core.js') + '\nconst messages = ' + JSON.stringify(messages) + '\n' + read('src/app.js')
}
const html = read('src/index.html').replace(/\{\{(\w+)\}\}/g,(_,name)=>assets[name])
fs.writeFileSync(path.join(__dirname,'LXRoomRibbon.html'), html)
console.log('Built LXRoomRibbon.html', Buffer.byteLength(html), 'bytes')
// Finalize only the standalone document, never the browser extension.
;{
  const localFS = require('node:fs');
  const file = require('node:path').join(__dirname, 'LXRoomRibbon.html');
  const page = localFS.readFileSync(file, 'utf8');
  localFS.writeFileSync(file, require('./workspace.cjs')(page));
}
