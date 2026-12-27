const fs=require('node:fs');
const path=require('node:path');
const read=name=>fs.readFileSync(path.join(__dirname,name),'utf8').replace(/\r\n/g,'\n');
const html=read('studio/page.html').replace(/\{\{([\w./-]+)\}\}/g,(_,name)=>read(name).trim());
fs.writeFileSync(path.join(__dirname,'LXPanelHeather.html'),html);
