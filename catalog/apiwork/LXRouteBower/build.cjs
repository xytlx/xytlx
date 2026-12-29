'use strict';
const fs=require('node:fs'),path=require('node:path');
const load=file=>fs.readFileSync(path.join(__dirname,file),'utf8').replace(/\r\n/g,'\n').trimEnd();
const html=load('src/page.html')
 .replace('/*STYLE*/',()=>load('src/style.css'))
 .replace('/*APP*/',()=>['core','messages','ui'].map(n=>load('src/'+n+'.js')).join('\n'))
 .replace('<!--ICON-->',()=>load('icon.svg').replace('<svg ','<svg aria-hidden="true" '));
fs.writeFileSync(path.join(__dirname,'LXRouteBower.html'),html+'\n');
// Finalize only the standalone document, never the browser extension.
;{
  const localFS = require('node:fs');
  const file = require('node:path').join(__dirname, 'LXRouteBower.html');
  const page = localFS.readFileSync(file, 'utf8');
  localFS.writeFileSync(file, require('./workspace.cjs')(page));
}
