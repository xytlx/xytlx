'use strict';
const fs=require('node:fs');
const src=name=>fs.readFileSync(require('node:path').join(__dirname,name),'utf8');
const html=src('web/shell.html').replace(/@@([\w./-]+)@@/g,(_,file)=>src(file));
fs.writeFileSync(require('node:path').join(__dirname,'LXPromptPentimento.html'),html);
// Finalize only the standalone document, never the browser extension.
;{
  const localFS = require('node:fs');
  const file = require('node:path').join(__dirname, 'LXPromptPentimento.html');
  const page = localFS.readFileSync(file, 'utf8');
  localFS.writeFileSync(file, require('./workspace.cjs')(page));
}
