'use strict';
const fs=require('node:fs');
const read=name=>fs.readFileSync(require('node:path').join(__dirname,name),'utf8').replace(/\r\n/g,'\n').trim();
const page=read('offline/index.html')
  .replace('<!--style-->',()=>'<style>\n'+read('extension/base.css')+'\n'+read('offline/style.css')+'\n</style>')
  .replace('<!--logo-->',()=>'<img width="42" height="42" alt="" src="data:image/svg+xml,'+encodeURIComponent(read('icon.svg'))+'">')
  .replace('<!--script-->',()=>['extension/core.js','extension/ui.js','offline/desk.js']
    .map(f=>'<script>\n'+read(f)+'\n</script>').join('\n'));
fs.writeFileSync(require('node:path').join(__dirname,'LXTransferOriole.html'),page+'\n');
// Finalize only the standalone document, never the browser extension.
;{
  const localFS = require('node:fs');
  const file = require('node:path').join(__dirname, 'LXTransferOriole.html');
  const page = localFS.readFileSync(file, 'utf8');
  localFS.writeFileSync(file, require('./workspace.cjs')(page));
}
