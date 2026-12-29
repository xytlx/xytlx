'use strict';
const fs = require('node:fs');
const path = require('node:path');
const read = f => fs.readFileSync(path.join(__dirname,f),'utf8').replace(/\r\n/g,'\n').trim();
const icon = read('icon.svg');
const parts = {
  favicon:'data:image/svg+xml;base64,'+Buffer.from(icon).toString('base64'),
  icon, css:read('src/style.css'), core:read('src/core.js'), app:read('src/app.js'),
  messages:JSON.stringify(JSON.parse(read('src/messages.json'))).replace(/</g,'\\u003c')
};
const html = read('src/ui.html').replace(/\{\{(\w+)\}\}/g,(_,key)=>{
  if (!parts[key]) throw new Error('Missing build input '+key);
  return parts[key];
});
fs.writeFileSync(process.argv[2] || 'LXGridPapery.html',require('./workspace.cjs')(html+'\n'));
