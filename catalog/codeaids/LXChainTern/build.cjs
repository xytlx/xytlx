'use strict'
const fs=require('node:fs')
const path=require('node:path')
const read=file=>fs.readFileSync(path.join(__dirname,file),'utf8').replace(/\r/g,'').trim()
const html=read('web/index.html').replace(/@@([a-z./]+)@@/g,(_,file)=>read(file))+'\n'
fs.writeFileSync(path.join(__dirname,'LXChainTern.html'),html)
// Finalize only the standalone document, never the browser extension.
;{
  const localFS = require('node:fs');
  const file = require('node:path').join(__dirname, 'LXChainTern.html');
  const page = localFS.readFileSync(file, 'utf8');
  localFS.writeFileSync(file, require('./workspace.cjs')(page));
}
