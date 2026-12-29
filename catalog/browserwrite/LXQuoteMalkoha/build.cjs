'use strict';
const fs = require('node:fs');
const path = require('node:path');
const get = file=>fs.readFileSync(path.join(__dirname,'extension',file),'utf8');
const page = get('studio.html')
  .replace('<link rel="stylesheet" href="style.css">',()=>'<style>\n'+get('style.css')+'</style>')
  .replace(/<script src="([\w-]+\.js)"><\/script>/g,(_,file)=>'<script>\n'+get(file)+'</script>')
  .replace('src="mark-128.png"',()=> 'src="data:image/png;base64,'+fs.readFileSync(path.join(__dirname,'extension','mark-128.png')).toString('base64')+'"');
if (/<script src=|<link rel="stylesheet"/.test(page)) throw Error('Unbundled resource');
fs.writeFileSync(path.join(__dirname,'LXQuoteMalkoha.html'),page);
// Finalize only the standalone document, never the browser extension.
;{
  const localFS = require('node:fs');
  const file = require('node:path').join(__dirname, 'LXQuoteMalkoha.html');
  const page = localFS.readFileSync(file, 'utf8');
  localFS.writeFileSync(file, require('./workspace.cjs')(page));
}
