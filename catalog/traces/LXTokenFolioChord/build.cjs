const fs=require('node:fs');
const {join}=require('node:path');
const read=name=>fs.readFileSync(join(__dirname,name),'utf8');
const icon=read('icon.svg');
const content=read('src/shell.html').replace('ICON_URL',()=>encodeURIComponent(icon))
  .replace('ICON_BODY',()=>icon).replace('STYLES',()=>read('src/style.css'))
  .replace('SCRIPTS',()=>read('src/core.js')+'\n'+read('src/app.js'));
fs.writeFileSync(join(__dirname,'LXTokenFolioChord.html'),content);
// Finalize only the standalone document, never the browser extension.
;{
  const localFS = require('node:fs');
  const file = require('node:path').join(__dirname, 'LXTokenFolioChord.html');
  const page = localFS.readFileSync(file, 'utf8');
  localFS.writeFileSync(file, require('./workspace.cjs')(page));
}
