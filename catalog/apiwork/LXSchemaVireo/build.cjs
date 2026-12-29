'use strict';
const fs=require('node:fs');
const path=require('node:path');
const read=name=>fs.readFileSync(path.join(__dirname,name),'utf8').replace(/\r\n?/g,'\n').trim();
const icon='data:image/svg+xml;base64,'+Buffer.from(read('icon.svg')).toString('base64');
const blocks={
  ICON:icon,
  CSS:read('ui/style.css'),
  CORE:read('adapter/core.cjs'),
  MESSAGES:read('ui/messages.json'),
  SCRIPT:read('ui/app.js')
};
const html=read('ui/index.html').replace(/@@([A-Z]+)@@/g,(_,key)=>blocks[key])+'\n';
fs.writeFileSync(path.join(__dirname,'LXSchemaVireo.html'),html);
