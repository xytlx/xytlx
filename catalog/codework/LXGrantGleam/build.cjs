'use strict';
const fs=require('node:fs'),path=require('node:path');
const read=name=>fs.readFileSync(path.join(__dirname,name),'utf8').replace(/\r\n/g,'\n');
const assets={
  icon:read('icon.svg').replace('<svg ','<svg aria-hidden="true" '),
  css:read('style.css'),
  app:read('core.js')+'\nconst messages='+read('messages.json')+';\n'+read('ui.js'),
  license:read('LICENSE')
};
const html=read('layout.html').replace(/@@(icon|css|app|license)@@/g,(_,key)=>assets[key]);
fs.writeFileSync(path.join(__dirname,'LXGrantGleam.html'),html);
