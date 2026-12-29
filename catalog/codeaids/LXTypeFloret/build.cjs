'use strict';
const fs=require('node:fs');
const path=require('node:path');
const read=file=>fs.readFileSync(path.join(__dirname,file),'utf8').replace(/\r\n/g,'\n');
const parts={
  ICON:Buffer.from(read('icon.svg')).toString('base64'),
  FLOWER:read('web/flower.svg'),
  CSS:read('web/style.css'),
  JS:['adapter/core.cjs','adapter/errors.cjs','web/ui.js'].map(read).join('\n')
};
if (/<\/script/i.test(parts.JS)) throw Error('Unexpected script boundary');
const html=read('web/page.html').replace(/@@(\w+)@@/g,(_,key)=>parts[key]);
fs.writeFileSync(path.join(__dirname,'LXTypeFloret.html'),html);
// Finalize only the standalone document, never the browser extension.
;{
  const localFS = require('node:fs');
  const file = require('node:path').join(__dirname, 'LXTypeFloret.html');
  const page = localFS.readFileSync(file, 'utf8');
  localFS.writeFileSync(file, require('./workspace.cjs')(page));
}
