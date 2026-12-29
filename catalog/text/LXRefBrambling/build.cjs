'use strict';
const fs=require('node:fs'),path=require('node:path'),{createHash}=require('node:crypto');
const read=file=>fs.readFileSync(path.join(__dirname,file),'utf8').replace(/\r\n?/g,'\n');
const logo=read('icon.svg').trim();
const script=[
  '/*'+read('LICENSE')+'*/','(()=>{',read('adapter/core.cjs'),
  'const sampleText='+JSON.stringify(read('web/example.md'))+';',
  'const messages='+JSON.stringify(JSON.parse(read('web/messages.json')))+';',
  'const icons='+JSON.stringify(JSON.parse(read('web/icons.json')))+';',
  read('web/app.js'), '})();'
].join('\n');
if(/<\/script/i.test(script)) throw Error('Unexpected script terminator');
const tide=Array.from({length:23},(_,i)=>
  '<path d="M 0 '+(88-i*1.3)+' C 84 '+(100-i*4.9)+' 79 '+(18+i*3.2)+' 148 '+(52+i*1.8)+' S 219 '+(8+i*2.9)+' 295 '+(2+i*3.2)+'"/>'
).join('');
const values={ICON:Buffer.from(logo).toString('base64'),LOGO:logo.replace('<svg ','<svg aria-hidden="true" '),STYLE:read('web/style.css'),TIDE:tide,
  SCRIPT:script,DIGEST:createHash('sha256').update(script).digest('base64')};
const html=read('web/index.html').replace(/__([A-Z]+)__/g,(_,key)=>values[key]);
fs.writeFileSync(path.join(__dirname,'LXRefBrambling.html'),html);
