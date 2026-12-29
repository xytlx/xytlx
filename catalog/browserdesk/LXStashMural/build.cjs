'use strict';
const fs=require('node:fs');
const path=require('node:path');
const at=name=>path.join(__dirname,'extension',name);
const read=name=>fs.readFileSync(at(name),'utf8');
const html=read('board.html')
  .replace('<link rel="stylesheet" href="style.css">',()=>'<style>\n'+read('style.css')+'</style>')
  .replace(/icon(32|48)\.png/g,name=>'data:image/png;base64,'+fs.readFileSync(at(name)).toString('base64'))
  .replace('<script src="native.js"></script>','')
  .replace(/<script src="(\w+\.js)"><\/script>/g,(_,name)=>'<script>\n'+read(name)+'</script>');
fs.writeFileSync(path.join(__dirname,'LXStashMural.html'),html);
// Finalize only the standalone document, never the browser extension.
;{
  const localFS = require('node:fs');
  const file = require('node:path').join(__dirname, 'LXStashMural.html');
  const page = localFS.readFileSync(file, 'utf8');
  localFS.writeFileSync(file, require('./workspace.cjs')(page));
}
