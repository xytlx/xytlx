'use strict';
// No minifier or runtime loaders. The offline page uses only hashed inline assets.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const read=(name,encoding='utf8')=>fs.readFileSync(path.join(__dirname,'extension',name),encoding);
const hash=text=>"'sha256-"+crypto.createHash('sha256').update(text).digest('base64')+"'";
let html=read('index.html');
const styles=read('style.css');
const scripts=['core.js','app.js'].map(name=>read(name));
const policy="default-src 'none'; base-uri 'none'; form-action 'none'; img-src data:; style-src "+hash(styles)+"; script-src "+scripts.map(hash).join(' ');
html=html.replace('<title>',()=>'<meta http-equiv="Content-Security-Policy" content="'+policy+'">\n<title>')
 .replace(/"(32|48)\.png"/g,(_,size)=>'"data:image/png;base64,'+read(size+'.png','base64')+'"')
 .replace('<link rel="stylesheet" href="style.css">',()=>'<style>'+styles+'</style>')
 .replace(/<script src="(core|app)\.js"><\/script>/g,(_,name)=>'<script>'+scripts[name==='app'?1:0]+'</script>');
fs.writeFileSync(path.join(__dirname,'LXReopenOriole.html'),html);
