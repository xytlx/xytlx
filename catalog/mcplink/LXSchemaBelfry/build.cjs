'use strict';
const fs=require('node:fs');
const read=file=>fs.readFileSync(__dirname+'/'+file,'utf8').trimEnd();
const svg=read('icon.svg');
const page=read('web/index.html').replace('ICON_URL','data:image/svg+xml;base64,'+Buffer.from(svg).toString('base64'))
  .replace('<!--mark-->',()=>svg)
  .replace('/*css*/',()=>read('web/style.css'))
  .replace('/*js*/',()=>[read('adapter/core.cjs'),'const labels='+read('web/messages.json')+';',read('web/app.js')].join('\n'));
fs.writeFileSync(__dirname+'/LXSchemaBelfry.html',page+'\n');
// Finalize only the standalone document, never the browser extension.
;{
  const localFS = require('node:fs');
  const file = require('node:path').join(__dirname, 'LXSchemaBelfry.html');
  const page = localFS.readFileSync(file, 'utf8');
  localFS.writeFileSync(file, require('./workspace.cjs')(page));
}
