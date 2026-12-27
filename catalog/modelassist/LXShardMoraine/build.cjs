'use strict'
const fs=require('node:fs')
const path=require('node:path')
const read=file=>fs.readFileSync(path.join(__dirname,file),'utf8').replace(/\r\n/g,'\n')
const icon=read('icon.svg').trim()
const html=read('web/index.html').replace('FAVICON',()=>Buffer.from(icon).toString('base64'))
  .replace('MARK',()=>icon).replace('STYLE',()=>read('web/style.css'))
  .replace('ENGINE',()=>read('adapter/core.cjs')).replace('APPJS',()=>read('web/app.js'))
fs.writeFileSync(path.join(__dirname,'LXShardMoraine.html'),html)
