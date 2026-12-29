'use strict';
const fs=require('node:fs'), path=require('node:path'), crypto=require('node:crypto');
const read=k=>fs.readFileSync(path.join(__dirname,'extension',k),'utf8').replace(/\r\n/g,'\n');
const hashes=[];
let app=read('app.html')
  .replace('<link rel="stylesheet" href="style.css">',()=>'<style>'+read('style.css')+'</style>')
  .replace('src="48.png"','src="data:image/png;base64,'+fs.readFileSync(path.join(__dirname,'extension','48.png')).toString('base64')+'"')
  .replace(/<script src="([\w.]+)"><\/script>/g,(_,file)=>{
    const js=read(file);
    if(/<\/script/i.test(js))throw Error('Unsafe inline script boundary');
    hashes.push("'sha256-"+crypto.createHash('sha256').update(js).digest('base64')+"'");
    return '<script>'+js+'</script>';
  });
const policy="default-src 'none'; base-uri 'none'; form-action 'none'; img-src data:; style-src 'unsafe-inline'; script-src "+hashes.join(' ');
app=app.replace('<meta charset="utf-8">',s=>s+'\n<meta http-equiv="Content-Security-Policy" content="'+policy+'">');
fs.writeFileSync(path.join(__dirname,'LXLinkTamarisk.html'),app);
