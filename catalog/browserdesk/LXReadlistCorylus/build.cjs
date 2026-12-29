'use strict';
const fs = require('node:fs');
const path = require('node:path');
const {createHash} = require('node:crypto');
function read(name,enc='utf8'){
  const text=fs.readFileSync(path.join(__dirname,'extension',name),enc);
  // Match newline normalization by the HTML parser before hashing inline resources.
  return enc==='utf8' ? text.replace(/\r\n?/g,'\n') : text;
}
const hash = s=>"'sha256-"+createHash('sha256').update(s).digest('base64')+"'";
const css = read('styles.css');
const scripts = ['core.js','messages.js','app.js'].map(x=>read(x));
const policy = "default-src 'none'; img-src data:; base-uri 'none'; form-action 'none'; style-src "+
  hash(css)+'; script-src '+scripts.map(hash).join(' ');
const html = read('index.html')
  .replace('<meta charset="utf-8">',s=>s+'\n<meta http-equiv="Content-Security-Policy" content="'+policy+'">')
  .replace(/"(32|48)\.png"/g,(_,n)=>'"data:image/png;base64,'+read(n+'.png','base64')+'"')
  .replace('<link rel="stylesheet" href="styles.css">',()=>'<style>'+css+'</style>')
  .replace(/<script src=".*?"><\/script>/g,()=>'<script>'+scripts.shift()+'</script>');
fs.writeFileSync(path.join(__dirname,'LXReadlistCorylus.html'),html);
