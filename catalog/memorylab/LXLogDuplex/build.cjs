'use strict';
const fs=require('node:fs');
const read=name=>fs.readFileSync(__dirname+'/'+name,'utf8').replace(/\r\n/g,'\n').trim();
const icon=read('icon.svg');
const parts={
  favicon:'data:image/svg+xml,'+encodeURIComponent(icon),
  logo:icon, css:read('web/style.css'), core:read('adapter/core.cjs'),
  messages:JSON.stringify(JSON.parse(read('web/messages.json'))), app:read('web/app.js')
};
const document=read('web/index.html').replace(/@@(\w+)@@/g,(_,key)=>parts[key]);
fs.writeFileSync(__dirname+'/LXLogDuplex.html',document+'\n');
// Finalize only the standalone document, never the browser extension.
;{
  const localFS = require('node:fs');
  const file = require('node:path').join(__dirname, 'LXLogDuplex.html');
  const page = localFS.readFileSync(file, 'utf8');
  localFS.writeFileSync(file, require('./workspace.cjs')(page));
}
