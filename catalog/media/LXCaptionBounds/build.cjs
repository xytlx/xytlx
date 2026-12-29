const fs = require('node:fs');
const path = require('node:path');
const read = f=>fs.readFileSync(path.join(__dirname,f),'utf8').replace(/\r\n?/g,'\n').trim();
const icon=read('icon.svg');
const template=read('src/page.html').replaceAll('<svg><use ','<svg aria-hidden="true"><use ');
const parts={
  ICON:icon.replace('<svg ','<svg aria-hidden="true" '),
  FAVICON:'data:image/svg+xml,'+encodeURIComponent(icon),
  STYLES:read('src/style.css'),
  SCRIPTS:['"use strict";','const messages='+read('src/messages.json')+';',read('src/core.cjs'),
    read('src/coast.js'),read('src/app.js')].join('\n')
};
const html=template.replace(/<!--([A-Z]+)-->/g,(_,name)=>{
  if(!Object.hasOwn(parts,name))throw new Error('Unknown template marker '+name);
  return parts[name];
});
fs.writeFileSync(path.join(__dirname,'LXCaptionBounds.html'),html+'\n');
// Finalize only the standalone document, never the browser extension.
;{
  const localFS = require('node:fs');
  const file = require('node:path').join(__dirname, 'LXCaptionBounds.html');
  const page = localFS.readFileSync(file, 'utf8');
  localFS.writeFileSync(file, require('./workspace.cjs')(page));
}
