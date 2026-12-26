'use strict'
const fs=require('node:fs')
const path=require('node:path')
const read=name=>fs.readFileSync(path.join(__dirname,name),'utf8').trim().replace(/\r\n/g,'\n')
const files={ICON:'icon.svg',STYLE:'style.css',CORE:'core.js',APP:'app.js'}
const page=read('shell.html').replace(/<!--ICON-->|\/\*(?:STYLE|CORE|APP)\*\//g,tag=>read(files[tag.match(/[A-Z]+/)[0]]))
fs.writeFileSync(path.join(__dirname,'LXCallTrellor.html'),page+'\n')
