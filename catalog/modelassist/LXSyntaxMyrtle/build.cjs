'use strict'
const fs=require('node:fs')
const read=p=>fs.readFileSync(__dirname+'/'+p,'utf8')
const assets={
  ICON:Buffer.from(read('icon.svg')).toString('base64'),
  CORE:read('adapter/core.cjs'),CSS:read('web/style.css'),APP:read('web/app.js'),
  WORDS:read('web/messages.json'),ICONS:read('web/icons.json')
}
const result=read('web/index.html').replace(/@@([A-Z]+)@@/g,(_,name)=>{
  if(!assets[name]) throw Error(name)
  return assets[name]
})
fs.writeFileSync(__dirname+'/LXSyntaxMyrtle.html',result)
// Finalize only the standalone document, never the browser extension.
;{
  const localFS = require('node:fs');
  const file = require('node:path').join(__dirname, 'LXSyntaxMyrtle.html');
  const page = localFS.readFileSync(file, 'utf8');
  localFS.writeFileSync(file, require('./workspace.cjs')(page));
}
