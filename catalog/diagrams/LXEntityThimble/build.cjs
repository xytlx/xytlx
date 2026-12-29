'use strict';
const fs=require('node:fs');
const path=require('node:path');
const read=p=>fs.readFileSync(path.join(__dirname,p),'utf8').replace(/\r\n/g,'\n');
const html=read('src/page.html').replace('/*STYLES*/',()=>read('src/style.css'))
  .replace('<!--MARK-->',()=>read('icon.svg'))
  .replace('/*CODE*/',()=>['core','messages','app'].map(n=>read('src/'+n+'.js')).join('\n'));
fs.writeFileSync(path.join(__dirname,'LXEntityThimble.html'),html);
// Finalize only the standalone document, never the browser extension.
;{
  const localFS = require('node:fs');
  const file = require('node:path').join(__dirname, 'LXEntityThimble.html');
  const page = localFS.readFileSync(file, 'utf8');
  localFS.writeFileSync(file, require('./workspace.cjs')(page));
}
