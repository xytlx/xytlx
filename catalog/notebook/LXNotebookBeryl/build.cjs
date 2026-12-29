'use strict'
const fs=require('node:fs')
const path=require('node:path')
const read=name=>fs.readFileSync(path.join(__dirname,name),'utf8').replace(/\r\n/g,'\n')
const parts={
  LOGO:read('icon.svg').replace('<svg ','<svg aria-hidden="true" '),
  STYLE:read('web/style.css'),
  SCRIPT:['adapter/core.cjs','web/page.js'].map(read).join('\n;\n')
}
if (/<\/script/i.test(parts.SCRIPT)) throw Error('Unsafe script boundary')
const html=read('web/index.html').replace(/@@(STYLE|SCRIPT|LOGO)@@/g,(_,k)=>parts[k])
fs.writeFileSync(path.join(__dirname,'LXNotebookBeryl.html'),html)
// Finalize only the standalone document, never the browser extension.
;{
  const localFS = require('node:fs');
  const file = require('node:path').join(__dirname, 'LXNotebookBeryl.html');
  const page = localFS.readFileSync(file, 'utf8');
  localFS.writeFileSync(file, require('./workspace.cjs')(page));
}
