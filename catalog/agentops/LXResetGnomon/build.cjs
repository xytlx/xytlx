'use strict'
const fs=require('node:fs')
const path=require('node:path')
const read=name=>fs.readFileSync(path.join(__dirname,name),'utf8').replace(/\r\n/g,'\n').trim()
const html=read('web/index.html').replace(/\{\{([\w./-]+)\}\}/g,(_,file)=>read(file))
fs.writeFileSync(path.join(__dirname,'LXResetGnomon.html'),html+'\n')
