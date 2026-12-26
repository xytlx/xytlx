const fs=require('node:fs');
const read=file=>fs.readFileSync(file,'utf8').trim();
const html=read('web/index.html').replace(/@@([\w./-]+)@@/g,(_,file)=>read(file));
fs.writeFileSync('LXScrollKestrel.html',html+'\n');
