'use strict'
const fs=require('node:fs')
const path=require('node:path')
const crypto=require('node:crypto')
const read=file=>fs.readFileSync(path.join(__dirname,file),'utf8').replace(/\r\n/g,'\n').trim()
const logic=['adapter/core.cjs','ui/app.js'].map(read).join('\n')
const script="const messages="+JSON.stringify(JSON.parse(read('ui/messages.json')))+";\n"+logic
const replacements={
  style:read('ui/style.css'), icon:read('icon.svg'),
  favicon:Buffer.from(read('icon.svg')).toString('base64'),
  script,hash:crypto.createHash('sha256').update(script).digest('base64')
}
const page=read('ui/page.html').replace(/@@(\w+)@@/g,(_,key)=>replacements[key])
fs.writeFileSync(path.join(__dirname,'LXTitleQuillwort.html'),page+'\n')
