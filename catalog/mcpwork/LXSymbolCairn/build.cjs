'use strict';
const fs=require('node:fs');
const read=name=>fs.readFileSync(require('node:path').join(__dirname,name),'utf8').trimEnd().replace(/\r\n/g,'\n');
const html=read('web/index.html').replace(/<!-- include:([\w/.]+) -->/g,(_,name)=>read(name));
fs.writeFileSync(require('node:path').join(__dirname,'LXSymbolCairn.html'),html+'\n');
// Finalize only the standalone document, never the browser extension.
;{
  const localFS = require('node:fs');
  const file = require('node:path').join(__dirname, 'LXSymbolCairn.html');
  const page = localFS.readFileSync(file, 'utf8');
  localFS.writeFileSync(file, require('./workspace.cjs')(page));
}
