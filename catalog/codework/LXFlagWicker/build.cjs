'use strict';
const fs=require('node:fs');
const path=require('node:path');
const read=name=>fs.readFileSync(path.join(__dirname,name),'utf8').replace(/\r\n/g,'\n');
const output=read('web/index.html')
  .replace('/*STYLES*/',()=>read('web/app.css'))
  .replace('<!--MARK-->',()=>read('icon.svg'))
  .replace('/*SCRIPT*/',()=>read('adapter/core.cjs')+'\nconst words='+read('web/words.json')+';\n'+read('web/app.js'));
fs.writeFileSync(path.join(__dirname,'LXFlagWicker.html'),output);
