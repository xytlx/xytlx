'use strict'
const fs=require('node:fs'), path=require('node:path'), crypto=require('node:crypto')
const read=file=>fs.readFileSync(path.join(__dirname,file),'utf8').replace(/\r\n/g,'\n')
const script=read('core.js')+'\n'+read('ui.js')
const hash=crypto.createHash('sha256').update(script).digest('base64')
const html=read('index.html').replace('__ICON__',Buffer.from(read('icon.svg')).toString('base64'))
  .replace('__HASH__',hash).replace('__STYLE__',()=>read('style.css')).replace('__SCRIPT__',()=>script)
fs.writeFileSync(path.join(__dirname,'LXHeaderTwill.html'),html)
// Finalize only the standalone document, never the browser extension.
;{
  const localFS = require('node:fs');
  const file = require('node:path').join(__dirname, 'LXHeaderTwill.html');
  const page = localFS.readFileSync(file, 'utf8');
  localFS.writeFileSync(file, require('./workspace.cjs')(page));
}
