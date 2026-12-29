'use strict'
const fs=require('node:fs'), path=require('node:path')
const read=f=>fs.readFileSync(path.join(__dirname,f),'utf8').replace(/\r\n/g,'\n').trim()
const icon=read('icon.svg')
const html=read('web/index.html').replace('/*CSS*/',()=>read('web/style.css'))
  .replace('<!--LOGO-->',()=>icon)
  .replace('<!--ICON-->',()=>'data:image/svg+xml,'+encodeURIComponent(icon))
  .replace('/*JS*/',()=>['adapter/core.cjs','web/zip.js','web/app.js','web/actions.js'].map(read).join('\n;\n'))
fs.writeFileSync(path.join(__dirname,'LXPlanOrrery.html'),html+'\n')
// Finalize only the standalone document, never the browser extension.
;{
  const localFS = require('node:fs');
  const file = require('node:path').join(__dirname, 'LXPlanOrrery.html');
  const page = localFS.readFileSync(file, 'utf8');
  localFS.writeFileSync(file, require('./workspace.cjs')(page));
}
