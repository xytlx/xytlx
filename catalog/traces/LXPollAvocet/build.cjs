'use strict';
const fs=require('node:fs'),path=require('node:path');
const read=k=>fs.readFileSync(path.join(__dirname,k),'utf8').replace(/\r\n/g,'\n');
const icon=read('icon.svg');
const assets={
  css:read('web/app.css'),icon,uri:'data:image/svg+xml;base64,'+Buffer.from(icon).toString('base64'),
  js:[read('adapter/core.cjs'),'const messages='+read('web/messages.json')+';',read('web/app.js')].join('\n'),
  license:read('LICENSE')
};
const page=read('web/template.html').replace(/@@(\w+)@@/g,(_,id)=>assets[id]);
fs.writeFileSync(path.join(__dirname,'LXPollAvocet.html'),page);
