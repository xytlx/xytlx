'use strict';
// Generate the file-mode lab with exactly the same UI and matcher as the add-on.
const fs=require('node:fs');
const path=require('node:path');
const read=file=>fs.readFileSync(path.join(__dirname,'extension',file),'utf8');
const html=read('index.html')
  .replace('<link rel="stylesheet" href="style.css">',()=>'<style>\n'+read('style.css')+'</style>')
  .replace(/<script src="([\w.-]+)"><\/script>/g,(_,file)=>
    file==='native.js' ? '' : '<script>\n'+read(file)+'</script>')
  .replace('src="icon48.png"',()=> 'src="data:image/png;base64,'+
    fs.readFileSync(path.join(__dirname,'extension/icon48.png')).toString('base64')+'"');
fs.writeFileSync(path.join(__dirname,'LXTabMandrel.html'),html);
// Finalize only the standalone document, never the browser extension.
;{
  const localFS = require('node:fs');
  const file = require('node:path').join(__dirname, 'LXTabMandrel.html');
  const page = localFS.readFileSync(file, 'utf8');
  localFS.writeFileSync(file, require('./workspace.cjs')(page));
}
