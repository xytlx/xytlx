'use strict'
const fs=require('node:fs')
const path=require('node:path')
const read=name=>fs.readFileSync(path.join(__dirname,name),'utf8').replace(/\r\n/g,'\n').trim()
const parts={
  LOGO:read('icon.svg'), ICON:Buffer.from(read('icon.svg')).toString('base64'),
  CSS:read('ui/style.css'), CORE:read('adapter/core.cjs'), APP:read('ui/app.js'),
  TEXT:read('ui/text.json'), ERRORS:read('adapter/errors.json')
}
const html=read('ui/index.html').replace(/@@([A-Z]+)@@/g,(_,key)=>parts[key])
fs.writeFileSync(path.join(__dirname,'LXPactLinden.html'),html+'\n')
// Finalize only the standalone document, never the browser extension.
;{
  const localFS = require('node:fs');
  const file = require('node:path').join(__dirname, 'LXPactLinden.html');
  const page = localFS.readFileSync(file, 'utf8');
  localFS.writeFileSync(file, require('./workspace.cjs')(page));
}
