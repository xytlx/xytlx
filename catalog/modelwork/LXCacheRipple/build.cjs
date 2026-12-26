'use strict';
const fs=require('node:fs');
const read=f=>fs.readFileSync(f,'utf8').replace(/\r\n/g,'\n');
const files={LICENSE:read('LICENSE'),CSS:read('src/style.css'),CORE:read('src/core.js'),APP:read('src/app.js'),
 ICON:Buffer.from(read('icon.svg')).toString('base64'),LOCALES:JSON.stringify(JSON.parse(read('src/locales.json')))};
const html=read('src/page.html').replace(/@@([A-Z]+)@@/g,(_,name)=>files[name]);
fs.writeFileSync('LXCacheRipple.html',html);
