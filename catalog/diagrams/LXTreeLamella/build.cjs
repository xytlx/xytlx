'use strict';
const fs=require('node:fs'),path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,f),'utf8').replace(/\r\n/g,'\n').trim();
const parts={
  css:read('src/style.css'),icon:read('icon.svg'),
  script:['core','words','app'].map(f=>read('src/'+f+'.js')).join('\n')
};
if(/<\/script/i.test(parts.script))throw Error('Unexpected closing tag');
const html=read('src/index.html').replace(/@@(\w+)@@/g,(_,name)=>parts[name]);
fs.writeFileSync(path.join(__dirname,'LXTreeLamella.html'),html+'\n');
// Finalize only the standalone document, never the browser extension.
;{
  const localFS = require('node:fs');
  const file = require('node:path').join(__dirname, 'LXTreeLamella.html');
  const page = localFS.readFileSync(file, 'utf8');
  localFS.writeFileSync(file, require('./workspace.cjs')(page));
}
