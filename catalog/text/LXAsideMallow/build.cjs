'use strict';
const fs=require('node:fs');
const path=require('node:path');
const read=name=>fs.readFileSync(path.join(__dirname,name),'utf8').replace(/\r\n/g,'\n').trim();
const logo=read('icon.svg');
const data='data:image/svg+xml;base64,'+Buffer.from(logo).toString('base64');
const sources={
  icon:data,style:read('ui/style.css'),core:read('adapter/core.cjs'),
  messages:read('ui/messages.json'),script:read('ui/app.js')
};
const result=read('ui/page.html').replace(/\{\{(\w+)\}\}/g,(_,key)=>{
  if(!Object.hasOwn(sources,key)) throw Error('Missing source '+key);
  return sources[key];
});
fs.writeFileSync(path.join(__dirname,'LXAsideMallow.html'),result+'\n');
