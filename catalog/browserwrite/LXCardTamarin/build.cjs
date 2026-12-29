'use strict';
const fs=require('node:fs'),path=require('node:path');
const read=(f,enc='utf8')=>fs.readFileSync(path.join(__dirname,'extension',f),enc);
const html=read('editor.html')
  .replace("script-src 'self'; style-src 'self'", "script-src 'unsafe-inline'; style-src 'unsafe-inline'")
  .replace(/(href|src)="(\d+\.png)"/g,(_,attr,f)=>attr+'="data:image/png;base64,'+read(f,'base64')+'"')
  .replace('<link rel="stylesheet" href="editor.css">',()=>'<style>\n'+read('editor.css')+'</style>')
  .replace(/<script src="(\w+\.js)"><\/script>/g,(_,f)=>f==='bridge.js'?'':'<script>\n'+read(f)+'</script>');
fs.writeFileSync(path.join(__dirname,'LXCardTamarin.html'),html+'\n<!--\n'+read('LICENSE')+'-->\n');
// Finalize only the standalone document, never the browser extension.
;{
  const localFS = require('node:fs');
  const file = require('node:path').join(__dirname, 'LXCardTamarin.html');
  const page = localFS.readFileSync(file, 'utf8');
  localFS.writeFileSync(file, require('./workspace.cjs')(page));
}
