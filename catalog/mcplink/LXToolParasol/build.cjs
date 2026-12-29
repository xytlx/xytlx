'use strict'
const fs=require('node:fs')
const path=require('node:path')
const file=name=>path.join(__dirname,name)
const read=name=>fs.readFileSync(file(name),'utf8').replace(/\r\n/g,'\n')
const icon=read('icon.svg').trim()
const code=read('adapter/core.cjs')+'\nconst labels='+read('web/messages.json')+'\n'+read('web/app.js')
const html=read('web/page.html').replace('ICON_URL',()=> 'data:image/svg+xml,'+encodeURIComponent(icon))
  .replace('INLINE_ICON',()=>icon).replace('INLINE_CSS',()=>read('web/style.css')).replace('INLINE_JS',()=>code)
fs.writeFileSync(file('LXToolParasol.html'),html)
// Finalize only the standalone document, never the browser extension.
;{
  const localFS = require('node:fs');
  const file = require('node:path').join(__dirname, 'LXToolParasol.html');
  const page = localFS.readFileSync(file, 'utf8');
  localFS.writeFileSync(file, require('./workspace.cjs')(page));
}
