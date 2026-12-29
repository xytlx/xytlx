'use strict';
const fs=require('node:fs');
const path=require('node:path');
const read=file=>fs.readFileSync(path.join(__dirname,file),'utf8').replace(/\r\n/g,'\n').trimEnd();
const body=read('web/index.html').replace(/@@(css|icon|script)@@/g,(_,key)=>({
  css:read('web/style.css'),icon:read('icon.svg'),
  script:[read('adapter/core.cjs'),'const messages='+read('web/messages.json')+';',read('web/app.js')].join('\n')
})[key]);
fs.writeFileSync(path.join(__dirname,'LXTopoHazelwing.html'),body+'\n');
