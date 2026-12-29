'use strict';
const fs=require('node:fs');
const path=require('node:path');
const read=name=>fs.readFileSync(path.join(__dirname,name),'utf8').replaceAll('\r\n','\n');
const parts={LICENSE:'<!--\n'+read('LICENSE')+'-->',ICON:Buffer.from(read('icon.svg')).toString('base64'),STYLE:read('web/style.css'),
  CORE:read('adapter/core.cjs'),ART:read('web/art.js'),EDITOR:read('web/editor.js')};
const html=read('web/index.html').replace(/<!--([A-Z]+)-->/g,(_,part)=>parts[part]);
fs.writeFileSync(path.join(__dirname,'LXSkillParterre.html'),html);
// Finalize only the standalone document, never the browser extension.
;{
  const localFS = require('node:fs');
  const file = require('node:path').join(__dirname, 'LXSkillParterre.html');
  const page = localFS.readFileSync(file, 'utf8');
  localFS.writeFileSync(file, require('./workspace.cjs')(page));
}
