'use strict';
const fs=require('node:fs');
const path=require('node:path');
const read=name=>fs.readFileSync(path.join(__dirname,'extension',name),'utf8').replace(/\r\n/g,'\n');
const image=fs.readFileSync(path.join(__dirname,'extension','icon48.png')).toString('base64');
const license=fs.readFileSync(path.join(__dirname,'LICENSE'),'utf8').replace(/\r\n/g,'\n');
const html=read('index.html')
  .replace('<!doctype html>','<!doctype html>\n<!--\n'+license+'-->')
  .replace('<title>', '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; img-src data:; style-src \'unsafe-inline\'; script-src \'unsafe-inline\'; base-uri \'none\'; form-action \'none\'">\n<title>')
  .replaceAll('icon48.png','data:image/png;base64,'+image)
  .replace('<link rel="stylesheet" href="style.css">',()=>'<style>\n'+read('style.css')+'</style>')
  .replace(/<script src="([a-z]+\.js)"><\/script>/g,(_,file)=>file==='capture.js'?'':'<script>\n'+read(file)+'</script>');
fs.writeFileSync(path.join(__dirname,'LXTabGrevillea.html'),html);
