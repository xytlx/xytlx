'use strict';
const fs=require('node:fs');
const path=require('node:path');
const read=name=>fs.readFileSync(path.join(__dirname,name),'utf8').replace(/\r\n/g,'\n');
const html=read('web/index.html').replace(/\{\{([a-zA-Z.\/]+)\}\}/g,(_,file)=>read(file));
fs.writeFileSync(path.join(__dirname,'LXQueryMarigold.html'),html);
