'use strict';
const fs=require('node:fs');
const path=require('node:path');
const read=name=>fs.readFileSync(path.join(__dirname,name),'utf8').trim();
const files={
  notice:read('LICENSE'),
  styles:read('src/style.css'),
  icon:read('icon.svg').replace('<svg ','<svg aria-hidden="true" '),
  logic:[read('extension/core.js'),read('src/prints.js'),
    'const translations='+read('src/messages.json')+';',read('src/reader.js')].join('\n')
};
const html=read('src/reader.html').replace(/@@(notice|styles|icon|logic)@@/g,(_,k)=>files[k]);
fs.writeFileSync(path.join(__dirname,'LXSpotVetch.html'),html+'\n');
// Finalize only the standalone document, never the browser extension.
;{
  const localFS = require('node:fs');
  const file = require('node:path').join(__dirname, 'LXSpotVetch.html');
  const page = localFS.readFileSync(file, 'utf8');
  localFS.writeFileSync(file, require('./workspace.cjs')(page));
}
