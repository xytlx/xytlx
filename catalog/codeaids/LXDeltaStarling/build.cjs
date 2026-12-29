'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const read=file=>fs.readFileSync(path.join(__dirname,file),'utf8').replace(/\r\n/g,'\n');
const icon=read('icon.svg');
const script='/*'+read('LICENSE')+'*/\n'+read('adapter/core.cjs')+'\nconst messages='+read('web/messages.json')+';\n'+read('web/app.js');
const slots={HASH:crypto.createHash('sha256').update(script).digest('base64'),CSS:read('web/style.css'),
  SCRIPT:script,ICON:icon,FAVICON:Buffer.from(icon).toString('base64')};
const html=read('web/shell.html').replace(/@([A-Z]+)@/g,(_,key)=>slots[key]);
fs.writeFileSync(path.join(__dirname,'LXDeltaStarling.html'),html);
