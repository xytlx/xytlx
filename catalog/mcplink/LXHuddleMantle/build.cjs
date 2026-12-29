'use strict';
const fs=require('node:fs');
const path=require('node:path');
const read=file=>fs.readFileSync(path.join(__dirname,file),'utf8').replace(/\r\n/g,'\n').trimEnd();
const js=['adapter/core.cjs','web/art.js','web/app.js'].map(read).join('\n');
const html=read('web/page.html').replace('/*css*/',()=>read('web/style.css'))
  .replace('<head>',()=>'<head>\n<!-- LXHuddleMantle 0.1.1\n'+read('LICENSE')+'\n-->')
  .replace('<!--mark-->',()=>read('icon.svg'))
  .replace('/*js*/',()=>'const words='+read('web/messages.json')+';\n'+js);
fs.writeFileSync(path.join(__dirname,'LXHuddleMantle.html'),html+'\n');
// Finalize only the standalone document, never the browser extension.
;{
  const localFS = require('node:fs');
  const file = require('node:path').join(__dirname, 'LXHuddleMantle.html');
  const page = localFS.readFileSync(file, 'utf8');
  localFS.writeFileSync(file, require('./workspace.cjs')(page));
}
