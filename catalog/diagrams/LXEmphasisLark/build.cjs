'use strict';
const fs=require('node:fs'), path=require('node:path');
const read=name=>fs.readFileSync(path.join(__dirname,name),'utf8').trimEnd();
const files={
  CSS:read('style.css'), ICON:Buffer.from(read('icon.svg')).toString('base64'),
  SCRIPT:[read('adapter/core.cjs'),read('app.js')].join('\n')
};
const html=read('shell.html').replace(/\{\{(\w+)\}\}/g,(_,key)=>files[key]);
fs.writeFileSync(path.join(__dirname,'LXEmphasisLark.html'),html+'\n');
