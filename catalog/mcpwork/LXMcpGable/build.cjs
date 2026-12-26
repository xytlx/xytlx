'use strict'
const fs = require('node:fs')
const path = require('node:path')
const read = name=>fs.readFileSync(path.join(__dirname,name),'utf8').replace(/\r\n/g,'\n')
const out=read('index.html').replace(/<!-- inline:([\w.]+) -->/g,(_,name)=>read(name))
fs.writeFileSync(path.join(__dirname,'LXMcpGable.html'),out)
