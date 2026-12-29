'use strict';
const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto');
const read=(name,format='utf8')=>fs.readFileSync(path.join(__dirname,'extension',name),format);
const hashes=[];
const inline=(src)=>{
  const js=read(src);
  if (/<\/script/i.test(js)) throw Error('Invalid inline script');
  hashes.push("'sha256-"+crypto.createHash('sha256').update(js).digest('base64')+"'");
  return '<script>'+js+'</script>';
};
const html=read('index.html')
 .replace(/<link rel="stylesheet" href="style.css">/,()=>'<style>'+read('style.css')+'</style>')
 .replace(/(src|href)="(\d+\.png)"/g,(_,key,name)=>key+'="data:image/png;base64,'+read(name,'base64')+'"')
 .replace(/<script src="([\w.]+)"><\/script>/g,(_,name)=>inline(name))
 .replace("style-src 'self'; script-src 'self'; img-src data: 'self'","style-src 'unsafe-inline'; script-src "+hashes.join(' ')+"; img-src data:");
fs.writeFileSync(path.join(__dirname,'LXStarPhacelia.html'),html);
