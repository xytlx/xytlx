'use strict'
const fs=require('node:fs')
const path=require('node:path')
const read=name=>fs.readFileSync(path.join(__dirname,name),'utf8').trim().replace(/\r\n/g,'\n')
const files={ICON:'icon.svg',STYLE:'style.css',CORE:'core.js',APP:'app.js'}
const page=read('shell.html').replace(/<!--ICON-->|\/\*(?:STYLE|CORE|APP)\*\//g,tag=>read(files[tag.match(/[A-Z]+/)[0]]))
fs.writeFileSync(path.join(__dirname,'LXCallTrellor.html'),page+'\n')
// Finalize only the standalone document, never the browser extension.
;{
  const localFS = require('node:fs');
  const file = require('node:path').join(__dirname, 'LXCallTrellor.html');
  const page = localFS.readFileSync(file, 'utf8');
  localFS.writeFileSync(file, require('./workspace.cjs')(page));
}
