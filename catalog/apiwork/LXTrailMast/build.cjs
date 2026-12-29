'use strict'
const fs=require('node:fs')
process.chdir(__dirname)
const read=path=>fs.readFileSync(path,'utf8')
const pieces=['adapter/core.cjs','adapter/messages.cjs','web/zip.js','web/app.js']
const replacements={
  CSS:read('web/style.css'),
  ICON:fs.readFileSync('icon.svg').toString('base64'),
  JS:pieces.map(read).join('\n;\n')
}
const html=read('web/template.html').replace(/\{\{(ICON|JS|CSS)\}\}/g,(_,k)=>replacements[k])
fs.writeFileSync('LXTrailMast.html',html)
// Finalize only the standalone document, never the browser extension.
;{
  const localFS = require('node:fs');
  const file = require('node:path').join(__dirname, 'LXTrailMast.html');
  const page = localFS.readFileSync(file, 'utf8');
  localFS.writeFileSync(file, require('./workspace.cjs')(page));
}
