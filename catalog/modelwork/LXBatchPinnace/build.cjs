'use strict';
const fs=require('node:fs'),path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,f),'utf8').replace(/\r\n/g,'\n');
const html=read('web/page.html').replace(/@@([\w./]+)@@/g,(_,f)=>read(f).trim());
fs.writeFileSync(path.join(__dirname,'LXBatchPinnace.html'),html);
