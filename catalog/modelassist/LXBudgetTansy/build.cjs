'use strict';
const fs=require('node:fs');
const path=require('node:path');
const {createHash}=require('node:crypto');
const read=file=>fs.readFileSync(path.join(__dirname,file),'utf8').replace(/\r\n/g,'\n');
const data=file=>JSON.stringify(JSON.parse(read(file))).replace(/</g,'\\u003c');
const script=["'use strict';",read('adapter/core.cjs'),'const words='+data('web/messages.json')+';',
  'const sample='+data('web/sample.json')+';',read('web/app.js')].join('\n');
if(/<\/script/i.test(script)) throw Error('Unexpected script end');
const hash=createHash('sha256').update(script).digest('base64');
const html=read('web/page.html').replace('SCRIPT_HASH',hash)
  .replace('<html lang="en">',()=>'<html lang="en">\n<!--\n'+read('LICENSE')+'-->')
  .replace('/*STYLES*/',()=>read('web/style.css')).replace('<!--ICON-->',()=>read('icon.svg'))
  .replace('/*APP*/',()=>script);
fs.writeFileSync(path.join(__dirname,'LXBudgetTansy.html'),html);
