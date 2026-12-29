// Build from local files only. LF normalization also supports CRLF checkouts.
const fs=require('node:fs');
const path=require('node:path');
const {createHash}=require('node:crypto');
const read=name=>fs.readFileSync(path.join(__dirname,name),'utf8').replace(/\r\n/g,'\n').trim();
const script=["'use strict';",read('src/core.js'),'const words='+read('src/messages.json')+';',read('src/app.js')].join('\n');
const parts={
  HASH:createHash('sha256').update(script).digest('base64'),SCRIPT:script,
  CSS:read('src/style.css'),ICON:read('icon.svg'),ART:read('src/landscape.svg'),LICENSE:read('LICENSE')
};
fs.writeFileSync(path.join(__dirname,'LXPruneHarebell.html'),read('src/page.html').replace(/@([A-Z]+)@/g,(_,key)=>parts[key])+'\n');
