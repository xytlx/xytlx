'use strict';
const fs=require('node:fs');
const path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,f),'utf8').replace(/\r\n/g,'\n');
const html=read('src/page.html')
  .replace('/*sheet*/',()=>read('src/style.css'))
  .replace('%%icon%%',()=>Buffer.from(read('icon.svg')).toString('base64'))
  .replace('/*logic*/',()=>['adapter/core.cjs','src/icons.js','src/labels.js','src/app.js'].map(read).join('\n'));
fs.writeFileSync(path.join(__dirname,'LXPromptTiller.html'),html);
// Finalize only the standalone document, never the browser extension.
;{
  const localFS = require('node:fs');
  const file = require('node:path').join(__dirname, 'LXPromptTiller.html');
  const page = localFS.readFileSync(file, 'utf8');
  localFS.writeFileSync(file, require('./workspace.cjs')(page));
}
