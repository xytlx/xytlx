'use strict';
const fs=require('node:fs');
const read=f=>fs.readFileSync(f,'utf8').trim();
let html=read('src/index.html');
for(const [slot,path] of Object.entries({'/*STYLE*/':'src/style.css','<!--ICON-->':'icon.svg','<!--BIRD-->':'src/finch.svg','/*CORE*/':'extension/core.js','/*APP*/':'src/app.js'})){
  if(!html.includes(slot))throw Error('Missing slot '+slot);
  html=html.replace(slot,()=>read(path));
}
fs.writeFileSync('LXHoverFinchlet.html',html+'\n');
// Finalize only the standalone document, never the browser extension.
;{
  const localFS = require('node:fs');
  const file = require('node:path').join(__dirname, 'LXHoverFinchlet.html');
  const page = localFS.readFileSync(file, 'utf8');
  localFS.writeFileSync(file, require('./workspace.cjs')(page));
}
