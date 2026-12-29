'use strict';
const fs=require('node:fs'),path=require('node:path');
const read=file=>fs.readFileSync(path.join(__dirname,file),'utf8');
const icon=read('icon.svg');
const files={
  ICON:icon.replace('<svg ','<svg aria-hidden="true" '),
  FAVICON:'data:image/svg+xml;base64,'+Buffer.from(icon).toString('base64'),
  STYLE:read('web/style.css'),
  SCRIPT:[
    read('adapter/core.cjs'),
    'const messages='+read('web/messages.json')+';',
    'const errors='+read('adapter/messages.json')+';',
    read('web/app.js')
  ].join('\n')
};
const html=read('web/index.html').replace(/@@([A-Z]+)@@/g,(_,key)=>files[key]);
fs.writeFileSync(path.join(__dirname,'LXEscapeKyanite.html'),html);
// Finalize only the standalone document, never the browser extension.
;{
  const localFS = require('node:fs');
  const file = require('node:path').join(__dirname, 'LXEscapeKyanite.html');
  const page = localFS.readFileSync(file, 'utf8');
  localFS.writeFileSync(file, require('./workspace.cjs')(page));
}
