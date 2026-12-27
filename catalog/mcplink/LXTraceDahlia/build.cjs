'use strict';
const fs=require('node:fs'), path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,f),'utf8').replace(/\r\n/g,'\n').trim();
const html=read('ui/shell.html')
  .replace('<!--MARK-->',()=>read('icon.svg'))
  .replace('/*STYLE*/',()=>read('ui/console.css'))
  .replace('/*JS*/',()=>['adapter/core.cjs','ui/messages.js','ui/console.js'].map(read).join('\n'))
  .replace('<!--LICENSE-->',()=>'<!--\n'+read('LICENSE')+'\n-->');
fs.writeFileSync(path.join(__dirname,'LXTraceDahlia.html'),html+'\n');
