'use strict';
const fs=require('node:fs'),path=require('node:path');
const read=name=>fs.readFileSync(path.join(__dirname,name),'utf8').replace(/\r\n/g,'\n').trimEnd();
const assets={
  css:read('web/style.css'),app:read('web/app.js'),core:read('adapter/core.js'),
  sample:read('adapter/sample.b64'),icon:encodeURIComponent(read('icon.svg')),
  messages:read('adapter/messages.json'),license:read('LICENSE')
};
const html=read('web/index.html').replace(/@@(\w+)@@/g,(_,key)=>{
  if(!Object.hasOwn(assets,key)) throw new Error('Unknown input');
  return assets[key];
});
fs.writeFileSync(path.join(__dirname,'LXArchiveCorbel.html'),html+'\n');
