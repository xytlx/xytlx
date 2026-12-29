'use strict';
const fs=require('node:fs'), path=require('node:path');
const read=file=>fs.readFileSync(path.join(__dirname,'extension',file),'utf8').replace(/\r\n/g,'\n');
const content=read('index.html')
  .replace('<!--policy-->',()=>'<!--\n'+read('LICENSE')+'-->\n<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'unsafe-inline\'; style-src \'unsafe-inline\'; img-src data:; base-uri \'none\'; form-action \'none\'">')
  .replace(/icon(32|48)\.png/g,f=>'data:image/png;base64,'+fs.readFileSync(path.join(__dirname,'extension',f)).toString('base64'))
  .replace('<link rel="stylesheet" href="style.css">',()=>'<style>\n'+read('style.css')+'</style>')
  .replace(/<script src="(\w+\.js)"><\/script>/g,(_,f)=>'<script>\n'+read(f)+'</script>');
fs.writeFileSync(path.join(__dirname,'LXMarkPlectranthus.html'),content);
