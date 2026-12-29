'use strict';
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const read = name=>fs.readFileSync(path.join(__dirname,'extension',name),'utf8').replace(/\r\n/g,'\n');
const hashes=[];
function inline(type, text) {
  const key = "'sha256-"+crypto.createHash('sha256').update(text).digest('base64')+"'";
  hashes.push(type+'-src '+key);
  return '<'+type+'>'+text+'</'+type+'>';
}
const html = read('index.html')
  .replace('<link rel="stylesheet" href="style.css">',()=>inline('style',read('style.css')))
  .replace(/<script src="core.js">[\s\S]*<\/script>/,()=>inline('script',['core.js','strings.js','app.js'].map(read).join('\n')))
  .replace('<meta charset="utf-8">',()=>'<meta charset="utf-8">\n<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; base-uri \'none\'; form-action \'none\'; '+hashes.join('; ')+'">');
fs.writeFileSync(path.join(__dirname,'LXRemindAlder.html'),html);
// Finalize only the standalone document, never the browser extension.
;{
  const localFS = require('node:fs');
  const file = require('node:path').join(__dirname, 'LXRemindAlder.html');
  const page = localFS.readFileSync(file, 'utf8');
  localFS.writeFileSync(file, require('./workspace.cjs')(page));
}
