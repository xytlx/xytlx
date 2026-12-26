'use strict'
const fs = require('node:fs')
const path = require('node:path')
const read = file => fs.readFileSync(path.join(__dirname,file),'utf8').replaceAll('\r\n','\n').trim()
const files = {'icon':'icon.svg', 'style':'src/style.css','logic':'src/core.js','app':'src/app.js','reef':'src/reef.svg'}
const html = read('src/page.html').replace(/@@(\w+)@@/g,(_,name)=>read(files[name]))
fs.writeFileSync(path.join(__dirname,'LXProfileReef.html'),html+'\n')
