'use strict';
const fs=require('node:fs');
const path=require('node:path');
const read=(name,encoding='utf8')=>fs.readFileSync(path.join(__dirname,'extension',name),encoding);
const body=read('index.html')
  .replace('<link rel="stylesheet" href="style.css">',()=>'<style>\n'+read('style.css')+'</style>')
  .replace(/<script src="([\w.]+)"><\/script>/g,(_,name)=>'<script>\n'+read(name).replace(/<\/script/gi,'<\\/script')+'</script>')
  .replace(/"(32|48)\.png"/g,(_,size)=>'"data:image/png;base64,'+read(size+'.png','base64')+'"');
fs.writeFileSync(path.join(__dirname,'LXMarkupFinch.html'),body);
// Finalize only the standalone document, never the browser extension.
;{
  const localFS = require('node:fs');
  const file = require('node:path').join(__dirname, 'LXMarkupFinch.html');
  const page = localFS.readFileSync(file, 'utf8');
  localFS.writeFileSync(file, require('./workspace.cjs')(page));
}
