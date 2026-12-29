'use strict'
const fs=require('node:fs')
const path=require('node:path')
const {createHash}=require('node:crypto')
const read=name=>fs.readFileSync(path.join(__dirname,name),'utf8').replace(/\r\n/g,'\n')
const code=['adapter/core.cjs','ui/sample.js','ui/app.js'].map(read).join('\n;\n')
if(/<\/script/i.test(code))throw Error('Unexpected script end')
const values={
  SCRIPT:code,
  STYLE:read('ui/style.css'),
  ICON:read('icon.svg'),
  HASH:createHash('sha256').update(code).digest('base64'),
  LICENSE:read('LICENSE')
}
const out=read('ui/index.html').replace(/\{\{(\w+)\}\}/g,(_,name)=>values[name])
fs.writeFileSync(path.join(__dirname,'LXStreamJacana.html'),out)
