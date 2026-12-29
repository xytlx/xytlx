'use strict'
const fs = require('node:fs')
const path = require('node:path')
const read = name=>fs.readFileSync(path.join(__dirname,name),'utf8').replace(/\r\n/g,'\n')
const out=read('index.html').replace(/<!-- inline:([\w.]+) -->/g,(_,name)=>read(name))
fs.writeFileSync(path.join(__dirname,'LXMcpGable.html'),out)
// Finalize only the standalone document, never the browser extension.
;{
  const localFS = require('node:fs');
  const file = require('node:path').join(__dirname, 'LXMcpGable.html');
  const page = localFS.readFileSync(file, 'utf8');
  localFS.writeFileSync(file, require('./workspace.cjs')(page));
}
