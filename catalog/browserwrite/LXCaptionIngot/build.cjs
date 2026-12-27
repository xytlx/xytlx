'use strict';
const fs = require('node:fs');
const path = require('node:path');
const read = (file, format='utf8') => fs.readFileSync(path.join(__dirname,'extension',file),format);
const page=read('workbench.html')
  .replace('<!doctype html>', ()=>'<!doctype html>\n<!--\n'+read('LICENSE').trimEnd()+'\n-->')
  .replace("style-src 'self'; script-src 'self'", "style-src 'unsafe-inline'; script-src 'unsafe-inline'")
  .replaceAll('="32.png"','="data:image/png;base64,'+read('32.png','base64')+'"')
  .replace('<link rel="stylesheet" href="style.css">',()=>'<style>'+read('style.css')+'</style>')
  .replace(/<script src="([a-z]+\.js)"><\/script>/g,(_,file)=>'<script>'+read(file)+'</script>');
fs.writeFileSync(path.join(__dirname,'LXCaptionIngot.html'),page);
