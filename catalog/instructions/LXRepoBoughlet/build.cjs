'use strict'
const fs=require('node:fs')
const path=require('node:path')
const read=name=>fs.readFileSync(path.join(__dirname,name),'utf8')
const icon=read('icon.svg').trim()
const parts={
  ICON:icon,FAVICON:'data:image/svg+xml,'+encodeURIComponent(icon),
  CSS:read('web/style.css'),
  JS:['adapter/core.cjs','web/messages.js','web/sample.js','web/app.js'].map(read).join('\n;\n')
}
if(/<\/script/i.test(parts.JS)) throw Error('Unexpected closing script tag')
fs.writeFileSync(path.join(__dirname,'LXRepoBoughlet.html'),read('web/index.html').replace(/\{\{([A-Z]+)\}\}/g,(_,key)=>parts[key]))
// Finalize only the standalone document, never the browser extension.
;{
  const localFS = require('node:fs');
  const file = require('node:path').join(__dirname, 'LXRepoBoughlet.html');
  const page = localFS.readFileSync(file, 'utf8');
  localFS.writeFileSync(file, require('./workspace.cjs')(page));
}
