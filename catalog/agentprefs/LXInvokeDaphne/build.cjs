'use strict'
const fs=require('node:fs'),path=require('node:path')
const read=f=>fs.readFileSync(path.join(__dirname,f),'utf8').replace(/\r\n?/g,'\n')
const icon=read('icon.svg').trim()
const inline={
  LICENSE:read('LICENSE'), LOGO:icon, ICON:'data:image/svg+xml;base64,'+Buffer.from(icon).toString('base64'),
  CSS:read('ui/style.css'),
  JS:['adapter/core.cjs','ui/messages.js','ui/app.js'].map(read).join('\n;\n')
}
const html=read('ui/page.html').replace(/@@([A-Z]+)@@/g,(_,k)=>inline[k])
fs.writeFileSync(path.join(__dirname,'LXInvokeDaphne.html'),html)
