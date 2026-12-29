'use strict';
const fs=require('node:fs');
const path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,f),'utf8').replace(/\r\n/g,'\n');
const code=['adapter/core.cjs','ui/words.js','ui/chart.js','ui/app.js'].map(read).join('\n');
const icon=read('icon.svg');
const output=read('ui/index.html')
  .replace('<html lang="en">',()=>'<html lang="en">\n<!--\n'+read('LICENSE')+'-->')
  .replace('/*STYLE*/',()=>read('ui/style.css'))
  .replace('<!--MARK-->',()=>icon.replace('<svg ','<svg aria-hidden="true" '))
  .replace('FAVICON',()=>Buffer.from(icon).toString('base64'))
  .replace('/*PROGRAM*/',()=>code);
fs.writeFileSync(path.join(__dirname,'LXTokenFritillary.html'),output);
