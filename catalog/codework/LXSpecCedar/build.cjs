'use strict';
const fs=require('node:fs');
const path=require('node:path');
const read=file=>fs.readFileSync(path.join(__dirname,file),'utf8').replace(/\r\n/g,'\n').trimEnd();
const icon=read('icon.svg');
const parts={
  icon, favicon:'data:image/svg+xml;base64,'+Buffer.from(icon).toString('base64'),
  css:read('src/style.css'),
  js:["'use strict';",'const UI_TEXT = '+read('src/messages.json')+';',read('src/core.js'),read('src/app.js')].join('\n')
};
const page=read('src/page.html').replace(/@@(icon|favicon|css|js)@@/g,(_,key)=>parts[key]);
fs.writeFileSync(path.join(__dirname,'LXSpecCedar.html'),page+'\n');
// Finalize only the standalone document, never the browser extension.
;{
  const localFS = require('node:fs');
  const file = require('node:path').join(__dirname, 'LXSpecCedar.html');
  const page = localFS.readFileSync(file, 'utf8');
  localFS.writeFileSync(file, require('./workspace.cjs')(page));
}
