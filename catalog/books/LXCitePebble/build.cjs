'use strict'
const fs = require('node:fs')
const path = require('node:path')
const read = name => fs.readFileSync(path.join(__dirname,name),'utf8').replace(/\r\n?/g,'\n')
const icon = read('icon.svg').trim()
const parts = {
  icon:icon.replace('<svg ','<svg aria-hidden="true" '),
  favicon:'data:image/svg+xml,'+encodeURIComponent(icon),
  illustration:read('src/drawer.svg'),
  css:read('src/styles.css'),
  messages:JSON.stringify(JSON.parse(read('src/messages.json'))).replace(/</g,'\\u003c'),
  core:read('src/core.js'), app:read('src/app.js'), license:read('LICENSE')
}
const html = read('src/page.html').replace(/{{(\w+)}}/g,(_,k)=>{
  if(!Object.hasOwn(parts,k)) throw new Error('Missing '+k)
  return parts[k]
})
fs.writeFileSync(path.join(__dirname,'LXCitePebble.html'),html)
// Finalize only the standalone document, never the browser extension.
;{
  const localFS = require('node:fs');
  const file = require('node:path').join(__dirname, 'LXCitePebble.html');
  const page = localFS.readFileSync(file, 'utf8');
  localFS.writeFileSync(file, require('./workspace.cjs')(page));
}
