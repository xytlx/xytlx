'use strict';
const fs = require('node:fs');
process.chdir(__dirname);
const read = name=>fs.readFileSync(name,'utf8').trim();
const logo=read('icon.svg');
const markup=read('src/panel.html').replace('__LOGO__',logo.replace('<svg ','<svg aria-hidden="true" '));
const style=read('src/style.css');
const shared=[
  'const messages='+read('src/messages.json')+';',
  read('src/ui.js')
].join('\n');
const html='<!doctype html>\n<!--\n'+read('LICENSE')+'\n-->\n<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+
  '<title>LXColumnIlex</title><link rel="icon" href="data:image/svg+xml,'+encodeURIComponent(logo)+'">\n<style>\n'+style+'\n</style></head>\n'+
  '<body>\n'+markup+'\n<script>\n'+read('extension/core.js')+'\n(()=>{\n'+shared+'\n'+read('src/offline.js')+'\n})();\n</script>\n</body></html>\n';
const panel='(async()=>{\n"use strict";\nconst markup='+JSON.stringify(markup)+';\nconst css='+JSON.stringify(style)+';\n'+shared+'\n'+read('src/page.js')+'\n})();\n';
fs.writeFileSync('LXColumnIlex.html',html);
fs.writeFileSync('extension/panel.js',panel);
// Finalize only the standalone document, never the browser extension.
;{
  const localFS = require('node:fs');
  const file = require('node:path').join(__dirname, 'LXColumnIlex.html');
  const page = localFS.readFileSync(file, 'utf8');
  localFS.writeFileSync(file, require('./workspace.cjs')(page));
}
