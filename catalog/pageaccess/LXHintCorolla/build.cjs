const fs=require('node:fs')
const {join}=require('node:path')
const read=name=>fs.readFileSync(join(__dirname,name),'utf8').replace(/\r\n/g,'\n')
const html=read('reader/index.html')
  .replace('/*STYLE*/',()=>read('reader/style.css')+'\n'+require('./reader/prints.cjs').map((img,i)=>'.plate'+i+'{background-image:'+img+'}').join('\n'))
  .replace('<!--ICON-->',()=>read('icon.svg'))
  .replace('/*CORE*/',()=>read('extension/core.js'))
  .replace('/*LANG*/',()=> 'const copy = '+read('reader/messages.json'))
  .replace('/*APP*/',()=>read('reader/app.js'))
fs.writeFileSync(join(__dirname,'LXHintCorolla.html'),html)
// Finalize only the standalone document, never the browser extension.
;{
  const localFS = require('node:fs');
  const file = require('node:path').join(__dirname, 'LXHintCorolla.html');
  const page = localFS.readFileSync(file, 'utf8');
  localFS.writeFileSync(file, require('./workspace.cjs')(page));
}
