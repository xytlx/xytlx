'use strict';
const fs=require('node:fs'),path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,f),'utf8').replace(/\r\n/g,'\n').trimEnd();
const parts={LICENSE:read('LICENSE'),STYLE:read('web/style.css'),CORE:read('adapter/core.cjs'),UI:read('web/app.js'),
  LOGO:read('icon.svg').replace('<svg ','<svg aria-hidden="true" '),FAV:Buffer.from(read('icon.svg')).toString('base64')};
const html=read('web/page.html').replace(/%%([A-Z]+)%%/g,(_,name)=>parts[name]);
fs.writeFileSync(path.join(__dirname,'LXModelStarwort.html'),html+'\n');
// Finalize only the standalone document, never the browser extension.
;{
  const localFS = require('node:fs');
  const file = require('node:path').join(__dirname, 'LXModelStarwort.html');
  const page = localFS.readFileSync(file, 'utf8');
  localFS.writeFileSync(file, require('./workspace.cjs')(page));
}
