'use strict';
const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto');
const read=file=>fs.readFileSync(path.join(__dirname,'extension',file),'utf8').replace(/\r\n/g,'\n');
const hash=s=>"'sha256-"+crypto.createHash('sha256').update(s).digest('base64')+"'";
const scripts=[read('core.js'),read('app.js')];
const css=read('studio.css');
const policy="default-src 'none'; script-src "+scripts.map(hash).join(' ')+"; style-src "+hash(css)+"; img-src data:; object-src 'none'; base-uri 'none'; form-action 'none'";
const html=read('studio.html')
  .replace('<!-- policy -->','<meta http-equiv="Content-Security-Policy" content="'+policy+'">')
  .replace('<link rel="stylesheet" href="studio.css">',()=>'<style>'+css+'</style>')
  .replace('icons/48.png','data:image/png;base64,'+fs.readFileSync(path.join(__dirname,'extension/icons/48.png')).toString('base64'))
  .replace(/<script src="field.js"><\/script>/,'')
  .replace(/<script src="(core|app).js"><\/script>/g,(_,k)=>'<script>'+scripts[k==='core'?0:1]+'</script>');
fs.writeFileSync(path.join(__dirname,'LXDraftChicory.html'),html);
// Finalize only the standalone document, never the browser extension.
;{
  const localFS = require('node:fs');
  const file = require('node:path').join(__dirname, 'LXDraftChicory.html');
  const page = localFS.readFileSync(file, 'utf8');
  localFS.writeFileSync(file, require('./workspace.cjs')(page));
}
