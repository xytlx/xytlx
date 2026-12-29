'use strict';
const fs=require('node:fs');
const path=require('node:path');
const read=file=>fs.readFileSync(path.join(__dirname,'extension',file));
const image=file=>'data:image/'+(file.endsWith('svg')?'svg+xml':'png')+';base64,'+read(file).toString('base64');
const html=read('index.html').toString()
  .replace('<!doctype html>',()=>'<!doctype html>\n<!--\n'+read('LICENSE')+'-->')
  .replace('<link rel="stylesheet" href="style.css">',()=>'<style>\n'+read('style.css')+'</style>')
  .replace(/<script src="([^"]+)"><\/script>/g,(_,file)=>'<script>\n'+read(file)+'</script>')
  .replace(/"(32.png|48.png|shelf.svg)"/g,(_,file)=>'"'+image(file)+'"');
fs.writeFileSync(path.join(__dirname,'LXTabSamara.html'),html);
// Finalize only the standalone document, never the browser extension.
;{
  const localFS = require('node:fs');
  const file = require('node:path').join(__dirname, 'LXTabSamara.html');
  const page = localFS.readFileSync(file, 'utf8');
  localFS.writeFileSync(file, require('./workspace.cjs')(page));
}
