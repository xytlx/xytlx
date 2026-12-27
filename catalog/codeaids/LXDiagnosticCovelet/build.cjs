'use strict';
const fs=require('node:fs'),path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,f),'utf8').replace(/\r\n/g,'\n');
const pieces={ICON:read('icon.svg'),CSS:read('web/style.css'),CORE:read('adapter/core.cjs'),
  LOCALES:read('web/messages.json'),JS:read('web/ui.js')};
const html=read('web/index.html').replace(/@@(\w+)@@/g,(_,key)=>pieces[key]);
fs.writeFileSync(path.join(__dirname,'LXDiagnosticCovelet.html'),html);
