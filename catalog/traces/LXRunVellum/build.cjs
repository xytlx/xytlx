'use strict'
const fs=require('node:fs')
const path=require('node:path')
const crypto=require('node:crypto')
const read=name=>fs.readFileSync(path.join(__dirname,name),'utf8').replace(/\r\n/g,'\n')
const script=['core','sample','ui','app'].map(n=>read('src/'+n+'.js')).join('\n;\n')
const parts={
  script, license:read('LICENSE'), hash:crypto.createHash('sha256').update(script).digest('base64'),
  css:read('src/style.css'), icon:'data:image/svg+xml;base64,'+Buffer.from(read('icon.svg')).toString('base64')
}
const html=read('src/page.html').replace(/@@(\w+)@@/g,(_,k)=>parts[k])
fs.writeFileSync(path.join(__dirname,'LXRunVellum.html'),html)
// Finalize only the standalone document, never the browser extension.
;{
  const localFS = require('node:fs');
  const file = require('node:path').join(__dirname, 'LXRunVellum.html');
  const page = localFS.readFileSync(file, 'utf8');
  localFS.writeFileSync(file, require('./workspace.cjs')(page));
}
