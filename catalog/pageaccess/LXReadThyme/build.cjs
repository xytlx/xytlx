'use strict';
const fs=require('node:fs');
const path=require('node:path');
function read(name,encoding='utf8') {
  return fs.readFileSync(path.join(__dirname,'extension',name),encoding);
}
const html=read('desk.html')
  .replace('<!doctype html>',()=> '<!doctype html>\n<!--\n'+read('LICENSE')+'-->')
  .replace('<link rel="stylesheet" href="style.css">',()=>'<style>'+read('style.css')+'</style>')
  .replace('src="48.png"',()=> 'src="data:image/png;base64,'+read('48.png','base64')+'"')
  .replace(/<script src="([a-z]+\.js)"><\/script>/g,(_,file)=>'<script>\n'+read(file)+'</script>');
fs.writeFileSync(path.join(__dirname,'LXReadThyme.html'),html);
// Finalize only the standalone document, never the browser extension.
;{
  const localFS = require('node:fs');
  const file = require('node:path').join(__dirname, 'LXReadThyme.html');
  const page = localFS.readFileSync(file, 'utf8');
  localFS.writeFileSync(file, require('./workspace.cjs')(page));
}
