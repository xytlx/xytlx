'use strict';
const fs=require('node:fs');
const path=require('node:path');
const read=file=>fs.readFileSync(path.join(__dirname,'extension',file));
const html=read('review.html').toString()
  .replace('</head>',()=>'</head>\n<!--\n'+read('LICENSE')+'-->')
  .replace('<link rel="stylesheet" href="style.css">',()=>'<style>'+read('style.css')+'</style>')
  .replace('src="48.png"','src="data:image/png;base64,'+read('48.png').toString('base64')+'"')
  .replace(/<script src="([\w.]+)"><\/script>/g,(_,file)=>'<script>'+read(file)+'</script>');
fs.writeFileSync(path.join(__dirname,'LXSpaceBluebell.html'),html);
// Finalize only the standalone document, never the browser extension.
;{
  const localFS = require('node:fs');
  const file = require('node:path').join(__dirname, 'LXSpaceBluebell.html');
  const page = localFS.readFileSync(file, 'utf8');
  localFS.writeFileSync(file, require('./workspace.cjs')(page));
}
