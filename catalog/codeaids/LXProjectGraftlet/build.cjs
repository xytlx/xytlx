'use strict';
const fs = require('node:fs');
const path = require('node:path');
const read = file=>fs.readFileSync(path.join(__dirname,file),'utf8').replaceAll('\r\n','\n').trimEnd();
const icon=read('icon.svg');
const resources={
  favicon:'data:image/svg+xml;base64,'+Buffer.from(icon).toString('base64'),
  icon, css:read('web/style.css'), scripts:[
    read('adapter/core.cjs'),read('adapter/messages.cjs'),
    'const labels = '+read('web/labels.json')+';',read('web/app.js')
  ].join('\n')
};
const page=read('web/page.html').replace(/@@(\w+)@@/g,(_,key)=>resources[key])+
  '\n<!--\n'+read('LICENSE')+'\n-->';
fs.writeFileSync(path.join(__dirname,'LXProjectGraftlet.html'),page+'\n');
// Finalize only the standalone document, never the browser extension.
;{
  const localFS = require('node:fs');
  const file = require('node:path').join(__dirname, 'LXProjectGraftlet.html');
  const page = localFS.readFileSync(file, 'utf8');
  localFS.writeFileSync(file, require('./workspace.cjs')(page));
}
