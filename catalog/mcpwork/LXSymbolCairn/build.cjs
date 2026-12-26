'use strict';
const fs=require('node:fs');
const read=name=>fs.readFileSync(require('node:path').join(__dirname,name),'utf8').trimEnd().replace(/\r\n/g,'\n');
const html=read('web/index.html').replace(/<!-- include:([\w/.]+) -->/g,(_,name)=>read(name));
fs.writeFileSync(require('node:path').join(__dirname,'LXSymbolCairn.html'),html+'\n');
