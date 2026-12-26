'use strict';
const fs=require('node:fs'), path=require('node:path');
const read=p=>fs.readFileSync(path.join(__dirname,p),'utf8').replace(/\r\n/g,'\n');
const data=read('src/page.html').replace(/@@([\w./]+)@@/g,(_,file)=>read(file));
fs.writeFileSync(path.join(__dirname,'LXSkillTwinshoal.html'),data);
