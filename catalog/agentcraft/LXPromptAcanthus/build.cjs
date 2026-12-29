'use strict';
const fs=require('node:fs'),path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,f),'utf8').replace(/\r\n/g,'\n');
const icon='data:image/svg+xml;base64,'+Buffer.from(read('icon.svg')).toString('base64');
const script="'use strict';\nconst Core=(()=>{const module={};\n"+read('adapter/core.cjs')+
 '\nreturn module.exports})();\nconst words='+read('web/messages.json')+';\n'+read('web/app.js');
const content=script.replace(/<\/script/gi,'<\\/script');
const digest=require('node:crypto').createHash('sha256').update(content).digest('base64');
const html=read('web/index.html').replace('@@HASH@@',digest).replaceAll('@@ICON@@',icon).replace('@@CSS@@',()=>read('web/style.css'))
 .replace('@@APP@@',()=>content);
fs.writeFileSync(path.join(__dirname,'LXPromptAcanthus.html'),html);
