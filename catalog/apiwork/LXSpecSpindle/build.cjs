'use strict'
const fs=require('node:fs'),path=require('node:path')
const read=name=>fs.readFileSync(path.join(__dirname,name),'utf8').trim()
const code=['adapter/core.cjs','adapter/errors.cjs','adapter/sample.cjs','web/ui.js'].map(read).join('\n;\n')
const html=read('web/shell.html').replace('/*style*/',()=>read('web/style.css'))
 .replace('<!--logo-->',()=>read('icon.svg')).replace('/*logic*/',()=>code)
fs.writeFileSync(path.join(__dirname,'LXSpecSpindle.html'),html+'\n')
// Finalize only the standalone document, never the browser extension.
;{
  const localFS = require('node:fs');
  const file = require('node:path').join(__dirname, 'LXSpecSpindle.html');
  const page = localFS.readFileSync(file, 'utf8');
  localFS.writeFileSync(file, require('./workspace.cjs')(page));
}
