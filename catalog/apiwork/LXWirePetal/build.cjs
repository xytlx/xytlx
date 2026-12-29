'use strict';
const fs=require('node:fs');
const read=f=>fs.readFileSync(f,'utf8').replace(/\r\n?/g,'\n');
const html=read('src/page.html').replace(/\{\{(core|app|style|icon|favicon|license)\}\}/g,(_,k)=>{
  if(k==='license') return read('LICENSE');
  if(k==='icon') return read('icon.svg').replace('<svg ','<svg aria-hidden="true" ');
  if(k==='favicon') return 'data:image/svg+xml;base64,'+Buffer.from(read('icon.svg')).toString('base64');
  return read('src/'+k+(k==='style'?'.css':'.js'));
});
fs.writeFileSync('LXWirePetal.html',html);
// Finalize only the standalone document, never the browser extension.
;{
  const localFS = require('node:fs');
  const file = require('node:path').join(__dirname, 'LXWirePetal.html');
  const page = localFS.readFileSync(file, 'utf8');
  localFS.writeFileSync(file, require('./workspace.cjs')(page));
}
