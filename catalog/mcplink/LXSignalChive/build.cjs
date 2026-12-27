'use strict';
const {readFileSync,writeFileSync}=require('node:fs');
const path=require('node:path');
const read=name=>readFileSync(path.join(__dirname,name),'utf8').trim();
const parts={icon:read('icon.svg'),css:read('web/style.css'),core:read('adapter/core.cjs'),ui:read('web/app.js')};
const html=read('web/page.html').replace(/\[\[(\w+)\]\]/g,(_,key)=>parts[key]);
writeFileSync(path.join(__dirname,'LXSignalChive.html'),html+'\n');
