'use strict';
const fs=require('node:fs');
const path=require('node:path');
const read=file=>fs.readFileSync(path.join(__dirname,file),'utf8').replace(/\r\n/g,'\n');
const html=read('web/layout.html').replace(/@@([\w/.]+)@@/g,(_,file)=>read(file).trim());
fs.writeFileSync(path.join(__dirname,'LXPathHyssop.html'),html);
