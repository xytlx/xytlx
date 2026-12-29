const fs=require('node:fs');
const path=require('node:path');
const read=name=>fs.readFileSync(path.join(__dirname,name),'utf8').replaceAll('\r\n','\n');
const code=['extension/core.js','extension/messages.js','web/landscapes.js','web/app.js'].map(read).join('\n');
if(/<\/script/i.test(code))throw Error('Invalid inline script');
const html=read('web/page.html').replace('<!--ICON-->',()=>read('icon.svg'))
  .replace('/*STYLE*/',()=>read('web/page.css')).replace('/*SCRIPT*/',()=>code);
fs.writeFileSync(path.join(__dirname,'LXAltBracken.html'),html);
// Finalize only the standalone document, never the browser extension.
;{
  const localFS = require('node:fs');
  const file = require('node:path').join(__dirname, 'LXAltBracken.html');
  const page = localFS.readFileSync(file, 'utf8');
  localFS.writeFileSync(file, require('./workspace.cjs')(page));
}
