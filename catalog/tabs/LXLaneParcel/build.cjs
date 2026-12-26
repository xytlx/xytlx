'use strict';
const fs=require('node:fs'),path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,f),'utf8').replace(/\r\n/g,'\n');
const html=read('extension/panel.html')
  .replace('<link rel="stylesheet" href="style.css">',()=>'<style>\n'+read('extension/style.css')+'</style>')
  .replace(/<script src="([a-z]+\.js)"><\/script>/g,(_,f)=>
    '<script>\n'+read(f==='live.js'?'practice.js':'extension/'+f)+'</script>');
fs.writeFileSync(path.join(__dirname,'LXLaneParcel.html'),html);
