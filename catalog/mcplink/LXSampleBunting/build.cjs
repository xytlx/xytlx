'use strict';
const fs=require('node:fs');
const path=require('node:path');
const read=file=>fs.readFileSync(path.join(__dirname,file),'utf8').replace(/\r\n/g,'\n');
const icon=read('icon.svg').trim();
const html=read('web/index.html').replace(/@@([A-Z]+)@@/g,(_,key)=>({
  CSS:read('web/style.css'),LAB:read('adapter/core.cjs'),APP:read('web/app.js'),
  ICON:icon,ART:read('web/route.svg'),FAV:Buffer.from(icon).toString('base64'),
  LANGUAGE:JSON.stringify(JSON.parse(read('web/labels.json')))
})[key]);
fs.writeFileSync(path.join(__dirname,'LXSampleBunting.html'),html);
