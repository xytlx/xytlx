'use strict'
const fs=require('node:fs')
const path=require('node:path')
const read=f=>fs.readFileSync(path.join(__dirname,f),'utf8')
const labels=JSON.parse(read('web/messages.json'))
for(const [k,v] of Object.entries(labels.en)){
  if(!v || !labels['zh-CN'][k]) throw Error(k)
}
if(Object.keys(labels.en).length!==Object.keys(labels['zh-CN']).length) throw Error('Language keys differ')
const page=read('web/page.html').replace('<!doctype html>',()=> '<!doctype html>\n<!--\n'+read('LICENSE')+'-->').replace('<!--brand-->',()=>read('icon.svg'))
  .replace('/*style*/',()=>read('web/style.css'))
  .replace('/*app*/',()=>[read('adapter/core.cjs'),'const messages='+JSON.stringify(labels),
    read('web/example.js'),read('web/app.js')].join('\n'))
fs.writeFileSync(path.join(__dirname,'LXActionAsphodel.html'),page)
// Finalize only the standalone document, never the browser extension.
;{
  const localFS = require('node:fs');
  const file = require('node:path').join(__dirname, 'LXActionAsphodel.html');
  const page = localFS.readFileSync(file, 'utf8');
  localFS.writeFileSync(file, require('./workspace.cjs')(page));
}
