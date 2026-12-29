'use strict';
const fs=require('node:fs');
const path=require('node:path');
const read=name=>fs.readFileSync(path.join(__dirname,name),'utf8').replace(/\r\n/g,'\n').trim();
const icon=read('icon.svg');
const content={icon, favicon:'data:image/svg+xml;base64,'+Buffer.from(icon).toString('base64'),
  css:read('web/style.css'),script:['adapter/core.cjs','web/sample.js','web/ui.js'].map(read).join('\n')};
const html=read('web/index.html').replace(/@@(\w+)@@/g,(_,key)=>content[key]);
fs.writeFileSync(path.join(__dirname,'LXQueryQuilldew.html'),html+'\n');
