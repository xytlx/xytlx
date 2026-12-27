'use strict';
const fs=require('node:fs');
const path=require('node:path');
const read=file=>fs.readFileSync(path.join(__dirname,file),'utf8').replace(/\r\n/g,'\n');
const parts={
  ICON:Buffer.from(read('icon.svg')).toString('base64'),
  FLOWER:read('web/flower.svg'),
  CSS:read('web/style.css'),
  JS:['adapter/core.cjs','adapter/errors.cjs','web/ui.js'].map(read).join('\n')
};
if (/<\/script/i.test(parts.JS)) throw Error('Unexpected script boundary');
const html=read('web/page.html').replace(/@@(\w+)@@/g,(_,key)=>parts[key]);
fs.writeFileSync(path.join(__dirname,'LXTypeFloret.html'),html);
