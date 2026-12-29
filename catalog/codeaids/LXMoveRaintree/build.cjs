'use strict'
const fs=require('node:fs')
const path=require('node:path')
const read=name=>fs.readFileSync(path.join(__dirname,name),'utf8').replace(/\r\n/g,'\n')
const icon=read('icon.svg').trim()
const dict=JSON.parse(read('web/messages.json'))
const errors=JSON.parse(read('adapter/messages.json'))
for (const lang of Object.keys(dict)) Object.assign(dict[lang],errors[lang])
const html=read('web/app.html')
  .replace('<!doctype html>',()=> '<!doctype html>\n<!--\n'+read('LICENSE')+'-->')
  .replace('@@CSS@@',()=>read('web/app.css'))
  .replace('@@ICON@@',()=>icon)
  .replace('@@FAVICON@@',()=>Buffer.from(icon).toString('base64'))
  .replace('@@JS@@',()=>["'use strict'",read('adapter/core.cjs'),'const messages='+JSON.stringify(dict),read('web/app.js')].join('\n'))
fs.writeFileSync(path.join(__dirname,'LXMoveRaintree.html'),html)
// Finalize only the standalone document, never the browser extension.
;{
  const localFS = require('node:fs');
  const file = require('node:path').join(__dirname, 'LXMoveRaintree.html');
  const page = localFS.readFileSync(file, 'utf8');
  localFS.writeFileSync(file, require('./workspace.cjs')(page));
}
