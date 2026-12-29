'use strict';
const fs=require('node:fs'), path=require('node:path');
const read=file=>fs.readFileSync(path.join(__dirname,file),'utf8').replace(/\r\n/g,'\n').trim();
let output=read('web/index.html');
const parts = {license:'LICENSE',icon:'icon.svg',coast:'web/coast.svg',css:'web/reader.css',core:'extension/core.js',
  sample:'web/notes.json',messages:'web/messages.json',script:'web/reader.js'};
for (const [key,file] of Object.entries(parts)) {
  if(!output.includes('%%'+key+'%%'))throw Error('Missing slot '+key);
  output=output.replace('%%'+key+'%%',()=>read(file));
}
fs.writeFileSync(path.join(__dirname,'LXPageCormorant.html'),output+'\n');
