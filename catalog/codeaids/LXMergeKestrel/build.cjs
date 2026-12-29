'use strict';
const fs=require('node:fs');
const path=require('node:path');
const read=p=>fs.readFileSync(path.join(__dirname,p),'utf8').trimEnd();
const html=read('web/layout.html').replace(/@@([\w./-]+)@@/g,(_,p)=>read(p));
fs.writeFileSync(path.join(__dirname,'LXMergeKestrel.html'),html+'\n');
// Finalize only the standalone document, never the browser extension.
;{
  const localFS = require('node:fs');
  const file = require('node:path').join(__dirname, 'LXMergeKestrel.html');
  const page = localFS.readFileSync(file, 'utf8');
  localFS.writeFileSync(file, require('./workspace.cjs')(page));
}
