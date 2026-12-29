'use strict';
const fs=require('node:fs');
const path=require('node:path');
const read=name=>fs.readFileSync(path.join(__dirname,name),'utf8').trimEnd();
const html=read('offline/studio.html')
  .replace('<!--icon-->',()=>read('icon.svg'))
  .replace('/*style*/',()=>read('offline/studio.css'))
  .replace('/*logic*/',()=>read('extension/rules.js')+'\n'+read('offline/studio.js'));
fs.writeFileSync(path.join(__dirname,'LXWrapSandpiper.html'),html+'\n');
// Finalize only the standalone document, never the browser extension.
;{
  const localFS = require('node:fs');
  const file = require('node:path').join(__dirname, 'LXWrapSandpiper.html');
  const page = localFS.readFileSync(file, 'utf8');
  localFS.writeFileSync(file, require('./workspace.cjs')(page));
}
