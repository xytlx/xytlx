'use strict'
const fs=require('node:fs')
const path=require('node:path')
const read=file=>fs.readFileSync(path.join(__dirname,file),'utf8').replace(/\r\n/g,'\n').trimEnd()
const icon=read('icon.svg')
const parts={icon,favicon:Buffer.from(icon).toString('base64'),branch:read('web/branch.svg'),
  css:read('web/style.css'),app:read('web/app.js'),core:read('adapter/core.cjs')}
const result=read('web/shell.html').replace(/@@(\w+)@@/g,(_,k)=>parts[k])
fs.writeFileSync(path.join(__dirname,'LXClaspRosehip.html'),result+'\n')
// Finalize only the standalone document, never the browser extension.
;{
  const localFS = require('node:fs');
  const file = require('node:path').join(__dirname, 'LXClaspRosehip.html');
  const page = localFS.readFileSync(file, 'utf8');
  localFS.writeFileSync(file, require('./workspace.cjs')(page));
}
