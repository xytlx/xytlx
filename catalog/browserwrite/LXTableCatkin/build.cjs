'use strict';
const fs = require('node:fs');
const path = require('node:path');
const read = name => fs.readFileSync(path.join(__dirname,name),'utf8');
const html = read('extension/index.html')
  .replace('<!doctype html>',()=> '<!doctype html>\n<!--\n'+read('LICENSE')+'-->')
  .replace('<link rel="stylesheet" href="style.css">',()=>'<style>'+read('extension/style.css')+'</style>')
  .replace(/<script src="([\w.]+)"><\/script>/g,(_,file)=>'<script>'+read('extension/'+file)+'</script>')
  .replaceAll('src="48.png"',()=> 'src="data:image/svg+xml;base64,'+Buffer.from(read('icon.svg')).toString('base64')+'"')
  .replace('<body data-mode="page"','<body data-mode="offline"')
  .replace('<title>', '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'unsafe-inline\'; style-src \'unsafe-inline\'; img-src data:; base-uri \'none\'; form-action \'none\'"><title>');
fs.writeFileSync(path.join(__dirname,'LXTableCatkin.html'),html);
// Finalize only the standalone document, never the browser extension.
;{
  const localFS = require('node:fs');
  const file = require('node:path').join(__dirname, 'LXTableCatkin.html');
  const page = localFS.readFileSync(file, 'utf8');
  localFS.writeFileSync(file, require('./workspace.cjs')(page));
}
