'use strict'
const fs=require('node:fs')
const path=require('node:path')
const read=name=>fs.readFileSync(path.join(__dirname,name),'utf8').replace(/\r\n/g,'\n')
const files={STYLE:'ui/style.css',APP:'ui/app.js',ENGINE:'adapter/core.cjs',ICON:'icon.svg'}
const html=read('ui/index.html').replace(/@@(\w+)@@/g,(_,key)=>read(files[key]))
fs.writeFileSync(path.join(__dirname,'LXBranchCorm.html'),html)
// Finalize only the standalone document, never the browser extension.
;{
  const localFS = require('node:fs');
  const file = require('node:path').join(__dirname, 'LXBranchCorm.html');
  const page = localFS.readFileSync(file, 'utf8');
  localFS.writeFileSync(file, require('./workspace.cjs')(page));
}
