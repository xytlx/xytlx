'use strict';
const fs=require('node:fs');
const path=require('node:path');
function read(name) {
  return fs.readFileSync(path.join(__dirname,name),'utf8').replace(/\r\n?/g,'\n').trim();
}
const icon=read('icon.svg');
const tokens={
  LICENSE:read('LICENSE'), STYLE:read('src/style.css'), ICON:icon, FAVICON:Buffer.from(icon).toString('base64'),
  SCRIPT:read('src/core.js')+'\nconst strings='+read('src/messages.json')+';\n'+read('src/app.js')
};
const html=read('src/page.html').replace(/@@([A-Z]+)@@/g,(_,k)=>{
  if(!tokens[k]) throw new Error('Missing '+k);
  return tokens[k];
})+'\n';
fs.writeFileSync(path.join(__dirname,'LXBusyVeil.html'),html);
// Finalize only the standalone document, never the browser extension.
;{
  const localFS = require('node:fs');
  const file = require('node:path').join(__dirname, 'LXBusyVeil.html');
  const page = localFS.readFileSync(file, 'utf8');
  localFS.writeFileSync(file, require('./workspace.cjs')(page));
}
