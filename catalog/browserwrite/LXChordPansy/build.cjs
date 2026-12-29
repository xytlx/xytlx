'use strict';
const fs = require('node:fs');
const path = require('node:path');
const read = name=>fs.readFileSync(path.join(__dirname,name),'utf8').replace(/\r\n/g,'\n');
const scripts = ['extension/core.js','extension/words.js','extension/session.js','desk/desk.js'].map(read).join('\n');
const html = read('desk/index.html').replace('/* CSS */',()=>read('desk/desk.css'))
  .replace('<!-- logo -->',()=>read('icon.svg')).replace('/* JS */',()=>scripts);
fs.writeFileSync(path.join(__dirname,'LXChordPansy.html'),html.replace('<head>',()=>'<head>\n<!--\n'+read('LICENSE')+'-->'));
// Finalize only the standalone document, never the browser extension.
;{
  const localFS = require('node:fs');
  const file = require('node:path').join(__dirname, 'LXChordPansy.html');
  const page = localFS.readFileSync(file, 'utf8');
  localFS.writeFileSync(file, require('./workspace.cjs')(page));
}
