const fs=require('node:fs');
const path=require('node:path');
const get=name=>fs.readFileSync(path.join(__dirname,name),'utf8').replace(/\r\n/g,'\n');
const html=get('web/index.html')
  .replace('<!doctype html>',()=> '<!doctype html>\n<!--\n'+get('LICENSE')+'-->')
  .replace('/*STYLE*/',()=>get('web/style.css'))
  .replace('<!--LOGO-->',()=>get('icon.svg').replace('<svg ','<svg aria-hidden="true" '))
  .replace('/*SCRIPT*/',()=>['extension/core.js','web/ui.js'].map(get).join('\n'));
fs.writeFileSync(path.join(__dirname,'LXDiscussVervain.html'),html);
// Finalize only the standalone document, never the browser extension.
;{
  const localFS = require('node:fs');
  const file = require('node:path').join(__dirname, 'LXDiscussVervain.html');
  const page = localFS.readFileSync(file, 'utf8');
  localFS.writeFileSync(file, require('./workspace.cjs')(page));
}
