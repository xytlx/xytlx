'use strict';
const fs = require('node:fs');
const path = require('node:path');
const read = name => fs.readFileSync(path.join(__dirname,name),'utf8').replace(/\r\n/g,'\n').trim();
const icon = read('icon.svg');
const html = read('src/page.html')
  .replace('<!--ICON-->',()=>icon.replace('<svg ','<svg aria-hidden="true" '))
  .replace('<!--CSS-->',()=>'<style>\n'+read('src/style.css')+'\n</style>')
  .replace('<!--CODE-->',()=>'<script>\n'+['core','strings','app'].map(x=>read('src/'+x+'.js')).join('\n')+'\n</script>');
fs.writeFileSync(path.join(__dirname,'LXTimelineLapwing.html'),html+'\n');
// Finalize only the standalone document, never the browser extension.
;{
  const localFS = require('node:fs');
  const file = require('node:path').join(__dirname, 'LXTimelineLapwing.html');
  const page = localFS.readFileSync(file, 'utf8');
  localFS.writeFileSync(file, require('./workspace.cjs')(page));
}
