'use strict';
const fs=require('node:fs');
const read=f=>fs.readFileSync(f,'utf8').replace(/\r\n/g,'\n');
const files={LICENSE:read('LICENSE'),CSS:read('src/style.css'),CORE:read('src/core.js'),APP:read('src/app.js'),
 ICON:Buffer.from(read('icon.svg')).toString('base64'),LOCALES:JSON.stringify(JSON.parse(read('src/locales.json')))};
const html=read('src/page.html').replace(/@@([A-Z]+)@@/g,(_,name)=>files[name]);
fs.writeFileSync('LXCacheRipple.html',html);
// Finalize only the standalone document, never the browser extension.
;{
  const localFS = require('node:fs');
  const file = require('node:path').join(__dirname, 'LXCacheRipple.html');
  const page = localFS.readFileSync(file, 'utf8');
  localFS.writeFileSync(file, require('./workspace.cjs')(page));
}
