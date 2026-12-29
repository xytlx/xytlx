'use strict';
const fs = require('node:fs');
const path = require('node:path');
const read = name=>fs.readFileSync(path.join(__dirname,name),'utf8').replace(/\r\n/g,'\n');
const page = read('extension/popup.html')
  .replace('<html lang="en" class="popup">','<html lang="en" class="practice">')
  .replace('<link rel="stylesheet" href="style.css">',()=>'<style>\n'+read('extension/style.css')+'</style>')
  .replace(/<script src="([a-z]+\.js)"><\/script>/g,(_,name)=>
    '<script>\n'+read(name==='live.js'?'practice.js':'extension/'+name)+'</script>');
fs.writeFileSync(path.join(__dirname,'LXWindowShoal.html'),page);
console.log('Built LXWindowShoal.html');
// Finalize only the standalone document, never the browser extension.
;{
  const localFS = require('node:fs');
  const file = require('node:path').join(__dirname, 'LXWindowShoal.html');
  const page = localFS.readFileSync(file, 'utf8');
  localFS.writeFileSync(file, require('./workspace.cjs')(page));
}
