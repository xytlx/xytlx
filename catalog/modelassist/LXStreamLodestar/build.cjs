'use strict'
const fs=require('node:fs')
const path=require('node:path')
const read=f=>fs.readFileSync(path.join(__dirname,f),'utf8')
const icon=read('icon.svg').trim()
const script=['adapter/core.cjs','ui/samples.js','ui/labels.js','ui/app.js'].map(read).join('\n;\n')
if(/<\/script/i.test(script))throw Error('Unexpected closing script')
const output=read('ui/index.html')
  .replace('/*STYLE*/',()=>read('ui/style.css'))
  .replace('<!--ICON-->',()=>icon)
  .replace('ICON_URL',()=> 'data:image/svg+xml;base64,'+Buffer.from(icon).toString('base64'))
  .replace('/*SCRIPT*/',()=>script)
fs.writeFileSync(path.join(__dirname,'LXStreamLodestar.html'),output)
// Finalize only the standalone document, never the browser extension.
;{
  const localFS = require('node:fs');
  const file = require('node:path').join(__dirname, 'LXStreamLodestar.html');
  const page = localFS.readFileSync(file, 'utf8');
  localFS.writeFileSync(file, require('./workspace.cjs')(page));
}
