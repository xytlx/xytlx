'use strict';
const fs=require('node:fs'),path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,f),'utf8').replace(/\r\n/g,'\n').trimEnd();
const parts={STYLE:read('src/style.css'),ICON:read('icon.svg'),SOURCE:[read('src/core.js'),'const labels='+read('src/labels.json')+';',read('src/app.js')].join('\n')};
const html=read('src/shell.html').replace(/@@(STYLE|ICON|SOURCE)@@/g,(_,key)=>parts[key]);
fs.writeFileSync(path.join(__dirname,'LXComponentFirth.html'),html+'\n');
