'use strict';
const fs=require('node:fs'),path=require('node:path');
const read=file=>fs.readFileSync(path.join(__dirname,file),'utf8').trimEnd();
const files={license:'LICENSE',style:'web/style.css',logo:'icon.svg',core:'adapter/core.cjs',messages:'web/messages.json'};
const html=read('web/index.html').replace(/\{\{(\w+)\}\}/g,(_,k)=>k==='app'?['base','parts','app','import'].map(n=>read('web/'+n+'.js')).join('\n'):read(files[k]))+'\n';
fs.writeFileSync(path.join(__dirname,'LXInboxCivet.html'),html);
// Finalize only the standalone document, never the browser extension.
;{
  const localFS = require('node:fs');
  const file = require('node:path').join(__dirname, 'LXInboxCivet.html');
  const page = localFS.readFileSync(file, 'utf8');
  localFS.writeFileSync(file, require('./workspace.cjs')(page));
}
