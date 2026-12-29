'use strict';
const fs=require('node:fs');
const path=require('node:path');
const read=file=>fs.readFileSync(path.join(__dirname,file),'utf8');
const icon=read('icon.svg');
const map={
  ICON:icon,FAVICON:Buffer.from(icon).toString('base64'),
  CSS:read('web/style.css'),
  SCRIPT:[read('adapter/core.cjs'),read('adapter/errors.cjs'),
    'const strings='+read('web/messages.json')+';',read('web/app.js')].join('\n')
};
const page=read('web/index.html').replace(/@@(\w+)@@/g,(_,key)=>map[key]);
fs.writeFileSync(path.join(__dirname,'LXCommentLacuna.html'),page);
// Finalize only the standalone document, never the browser extension.
;{
  const localFS = require('node:fs');
  const file = require('node:path').join(__dirname, 'LXCommentLacuna.html');
  const page = localFS.readFileSync(file, 'utf8');
  localFS.writeFileSync(file, require('./workspace.cjs')(page));
}
