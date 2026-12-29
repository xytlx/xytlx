'use strict'
const fs=require('node:fs'),path=require('node:path')
const read=name=>fs.readFileSync(path.join(__dirname,name),'utf8')
const sample=read('sample.patch')
require('./core.js').parse(sample)
const blocks={
  style:read('style.css'),logo:read('icon.svg').replace('<svg ','<svg aria-hidden="true" '),
  script:[read('core.js'),'const messages='+read('locales.json')+';\nconst sample='+JSON.stringify(sample)+';',read('ui.js')].join('\n')
}
const html=read('page.html').replace(/<!--(style|logo|script)-->/g,(_,k)=>blocks[k])
fs.writeFileSync(path.join(__dirname,'LXHunkTrellis.html'),html)
// Finalize only the standalone document, never the browser extension.
;{
  const localFS = require('node:fs');
  const file = require('node:path').join(__dirname, 'LXHunkTrellis.html');
  const page = localFS.readFileSync(file, 'utf8');
  localFS.writeFileSync(file, require('./workspace.cjs')(page));
}
