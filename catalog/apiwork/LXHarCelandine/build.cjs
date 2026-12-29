'use strict';
const fs=require('node:fs');
const path=require('node:path');
const read=file=>fs.readFileSync(path.join(__dirname,file),'utf8').replace(/\r\n/g,'\n');
const html=read('ui/shell.html')
  .replace('<!--ICON-->',()=>read('icon.svg'))
  .replace('/*STYLE*/',()=>read('ui/style.css'))
  .replace('/*SCRIPT*/',()=>[read('adapter/core.cjs'),'const labels='+read('ui/messages.json')+';',read('ui/app.js')].join('\n'));
fs.writeFileSync(path.join(__dirname,'LXHarCelandine.html'),html,'utf8');
